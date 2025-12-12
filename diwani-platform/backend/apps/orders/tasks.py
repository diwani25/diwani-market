"""
مهام Celery للطلبات والاستردادات
==================================

المهام المجدولة للطلبات:
- الموافقة التلقائية على الاستردادات المنتهية الصلاحية
"""

import logging
from datetime import timedelta
from typing import List, Dict, Any

from celery import shared_task
from django.db import transaction
from django.utils import timezone

logger = logging.getLogger(__name__)


@shared_task(
    name='orders.auto_approve_expired_refunds',
    bind=True,
    max_retries=3,
    default_retry_delay=300,
    queue='orders'
)
def auto_approve_expired_refunds(self):
    """
    موافقة تلقائية على refunds منتهية الصلاحية
    
    يتم تشغيلها كل 6 ساعات للتحقق من الموافقات المنتهية
    """
    from apps.orders.models import RefundApproval, OrderRefund
    from apps.orders.services import SplitRefundService
    
    try:
        # جلب الموافقات المنتهية الصلاحية
        expired_approvals = RefundApproval.objects.filter(
            status=RefundApproval.ApprovalStatus.PENDING,
            expires_at__lt=timezone.now()
        ).select_related('refund', 'order', 'vendor', 'refund__order')
        
        if not expired_approvals.exists():
            logger.info("No expired refund approvals found")
            return {'processed': 0, 'approved': 0, 'errors': []}
        
        split_refund_service = SplitRefundService()
        approved_count = 0
        errors = []
        
        # تجميع الموافقات حسب refund
        refunds_dict = {}
        for approval in expired_approvals:
            refund_id = str(approval.refund.id)
            if refund_id not in refunds_dict:
                refunds_dict[refund_id] = []
            refunds_dict[refund_id].append(approval)
        
        # معالجة كل refund
        for refund_id, approvals_list in refunds_dict.items():
            try:
                with transaction.atomic():
                    refund = approvals_list[0].refund
                    
                    # التحقق من حالة الاسترداد
                    if refund.status != OrderRefund.RefundStatus.REQUESTED:
                        logger.warning(f"Refund {refund_id} is not in REQUESTED status, skipping")
                        continue
                    
                    # الموافقة التلقائية على جميع الموافقات المنتهية لهذا refund
                    for approval in approvals_list:
                        approval.status = RefundApproval.ApprovalStatus.APPROVED
                        approval.auto_approved = True
                        approval.responded_at = timezone.now()
                        approval.response_notes = 'موافقة تلقائية بعد انتهاء المدة'
                        approval.save()
                        approved_count += 1
                        logger.info(f"Auto-approved refund approval {approval.id} for refund {refund_id}")
                    
                    # التحقق من موافقة جميع الموردين (إذا ParentOrder)
                    parent_order = refund.order
                    if parent_order.is_parent:
                        pending_approvals = RefundApproval.objects.filter(
                            refund=refund,
                            status=RefundApproval.ApprovalStatus.PENDING
                        ).count()
                        
                        if pending_approvals == 0:
                            # جميع الموردين وافقوا، بدء معالجة الإرجاع
                            logger.info(f"All approvals received for refund {refund_id}, processing refund")
                            split_refund_service.process_refund(refund)
                    else:
                        # طلب عادي، بدء معالجة الإرجاع مباشرة
                        logger.info(f"Processing refund {refund_id} after auto-approval")
                        split_refund_service.process_refund(refund)
                        
            except Exception as e:
                error_msg = f"Error processing refund {refund_id}: {str(e)}"
                logger.error(error_msg)
                errors.append({
                    'refund_id': refund_id,
                    'error': error_msg
                })
        
        result = {
            'processed': len(refunds_dict),
            'approved': approved_count,
            'errors': errors
        }
        
        logger.info(f"Auto-approval task completed: {result}")
        return result
        
    except Exception as e:
        logger.error(f"Auto-approval task failed: {e}")
        self.retry(exc=e)


@shared_task(
    name='orders.cleanup_old_refund_records',
    queue='orders'
)
def cleanup_old_refund_records(days: int = 90):
    """
    تنظيف سجلات الاسترداد القديمة
    
    Args:
        days: عدد الأيام (يتم حذف الأقدم من هذا)
    """
    from apps.orders.models import OrderRefund, RefundDistribution, RefundApproval
    
    cutoff_date = timezone.now() - timedelta(days=days)
    
    # حذف الاستردادات المكتملة القديمة فقط
    old_refunds = OrderRefund.objects.filter(
        status=OrderRefund.RefundStatus.COMPLETED,
        created_at__lt=cutoff_date
    )
    
    deleted_count = 0
    for refund in old_refunds:
        # حذف التوزيعات والموافقات المرتبطة
        RefundDistribution.objects.filter(refund=refund).delete()
        RefundApproval.objects.filter(refund=refund).delete()
        refund.delete()
        deleted_count += 1
    
    logger.info(f"Cleaned up {deleted_count} old refund records")
    return {'deleted': deleted_count}

