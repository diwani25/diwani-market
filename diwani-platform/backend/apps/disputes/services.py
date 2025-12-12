"""
خدمات نظام النزاعات
===================

Business Logic للنزاعات
"""

import logging
from decimal import Decimal
from typing import Dict, Optional, List
from uuid import UUID

from django.db import transaction
from django.utils import timezone

from .models import (
    Dispute, DisputeEvidence, DisputeMessage,
    DisputeType, DisputeStatus, DisputePriority, DisputeResolution
)
from apps.orders.models import Order
from apps.orders.services import SplitRefundService
from apps.notifications.tasks import send_notification_task


logger = logging.getLogger(__name__)


class DisputeService:
    """خدمة إدارة النزاعات"""
    
    def __init__(self):
        self.logger = logger
    
    @transaction.atomic
    def create_dispute(
        self,
        order: Order,
        customer,
        dispute_type: str,
        title: str,
        description: str,
        priority: str = DisputePriority.MEDIUM
    ) -> Dispute:
        """
        إنشاء نزاع جديد
        
        Args:
            order: الطلب المرتبط
            customer: العميل
            dispute_type: نوع النزاع
            title: عنوان النزاع
            description: وصف النزاع
            priority: الأولوية (افتراضي: MEDIUM)
        
        Returns:
            Dispute: النزاع المنشأ
        """
        # التحقق من ParentOrder
        if order.is_parent:
            raise ValueError("لا يمكن رفع نزاع على طلب رئيسي - يجب تحديد طلب فرعي")
        
        # التحقق من وجود vendor
        if not order.vendor:
            raise ValueError("الطلب لا يحتوي على مورد - لا يمكن رفع نزاع")
        
        # التحقق من عدم وجود نزاع مفتوح
        existing_dispute = Dispute.objects.filter(
            order=order,
            customer=customer,
            status__in=[DisputeStatus.PENDING, DisputeStatus.UNDER_REVIEW]
        ).first()
        
        if existing_dispute:
            raise ValueError("يوجد نزاع مفتوح بالفعل على هذا الطلب")
        
        # إنشاء النزاع
        dispute = Dispute.objects.create(
            order=order,
            customer=customer,
            vendor=order.vendor,
            dispute_type=dispute_type,
            title=title,
            description=description,
            priority=priority or DisputePriority.MEDIUM,
            status=DisputeStatus.PENDING,
        )
        
        self.logger.info(f"Dispute created: {dispute.id} for order {order.id}")
        return dispute
    
    @transaction.atomic
    def update_dispute_status(
        self,
        dispute: Dispute,
        status: str,
        updated_by
    ) -> Dispute:
        """
        تحديث حالة النزاع
        
        Args:
            dispute: النزاع
            status: الحالة الجديدة
            updated_by: المستخدم الذي قام بالتحديث
        """
        old_status = dispute.status
        dispute.status = status
        dispute.save(update_fields=['status', 'updated_at'])
        
        # إرسال إشعارات
        self._send_status_update_notifications(dispute, old_status, status, updated_by)
        
        self.logger.info(f"Dispute {dispute.id} status updated: {old_status} -> {status}")
        return dispute
    
    @transaction.atomic
    def resolve_dispute(
        self,
        dispute: Dispute,
        resolution: str,
        resolution_notes: str,
        resolved_by
    ) -> Dispute:
        """
        حل نزاع
        
        Args:
            dispute: النزاع
            resolution: القرار
            resolution_notes: ملاحظات القرار
            resolved_by: المستخدم الذي حل النزاع
        """
        if dispute.status == DisputeStatus.RESOLVED:
            raise ValueError("النزاع تم حله بالفعل")
        
        # حل النزاع
        dispute.resolve(
            resolution=resolution,
            notes=resolution_notes,
            resolved_by=resolved_by
        )
        
        # معالجة القرار (مثل استرداد المبلغ)
        self._process_resolution(dispute, resolution, resolution_notes)
        
        # إرسال إشعارات
        self._send_resolution_notifications(dispute, resolved_by)
        
        self.logger.info(f"Dispute {dispute.id} resolved: {resolution}")
        return dispute
    
    def _process_resolution(
        self,
        dispute: Dispute,
        resolution: str,
        resolution_notes: str
    ):
        """
        معالجة قرار النزاع
        
        إذا كان القرار يتطلب استرداد، يتم إنشاء refund تلقائياً
        """
        order = dispute.order
        
        # إذا كان القرار يتطلب استرداد
        if resolution in [DisputeResolution.FULL_REFUND, DisputeResolution.PARTIAL_REFUND]:
            try:
                from apps.orders.services import SplitRefundService
                split_refund_service = SplitRefundService()
                
                # حساب مبلغ الاسترداد
                if resolution == DisputeResolution.FULL_REFUND:
                    refund_amount = order.paid_amount
                else:
                    # PARTIAL_REFUND - يمكن تحديد المبلغ في resolution_notes أو استخدام نسبة
                    # افتراضي: 50% من المبلغ المدفوع
                    refund_amount = order.paid_amount * Decimal('0.5')
                
                # إنشاء refund
                refund = split_refund_service.request_refund(
                    order=order,
                    customer=dispute.customer,
                    refund_amount=refund_amount,
                    reason=f'حل نزاع: {dispute.title}',
                    reason_details=resolution_notes,
                )
                
                self.logger.info(f"Refund created for dispute {dispute.id}: {refund.id} - {refund_amount} SAR")
                
            except Exception as e:
                self.logger.error(f"Failed to create refund for dispute {dispute.id}: {e}")
                # لا نرفع Exception - النزاع تم حله حتى لو فشل الاسترداد
    
    def _send_status_update_notifications(
        self,
        dispute: Dispute,
        old_status: str,
        new_status: str,
        updated_by
    ):
        """إرسال إشعارات عند تحديث حالة النزاع"""
        try:
            # إشعار للعميل
            if new_status == DisputeStatus.UNDER_REVIEW:
                send_notification_task.delay(
                    recipient_id=dispute.customer.id,
                    title='تم بدء مراجعة النزاع',
                    body=f'تم بدء مراجعة النزاع على طلب #{dispute.order.order_number or str(dispute.order.id)}',
                    category='dispute_status_update',
                    priority=2,
                    channels=['websocket', 'push'],
                    data={
                        'dispute_id': str(dispute.id),
                        'order_id': str(dispute.order.id),
                        'status': new_status,
                    },
                    action_url=f'/orders/{dispute.order.id}/disputes/{dispute.id}',
                )
            
            # إشعار للمورد
            send_notification_task.delay(
                recipient_id=dispute.vendor.owner.id,
                title=f'تم تحديث حالة النزاع',
                body=f'تم تحديث حالة النزاع على طلب #{dispute.order.order_number or str(dispute.order.id)} إلى {dispute.get_status_display()}',
                category='dispute_status_update',
                priority=2,
                channels=['websocket', 'push'],
                data={
                    'dispute_id': str(dispute.id),
                    'order_id': str(dispute.order.id),
                    'status': new_status,
                },
                action_url=f'/vendor/disputes/{dispute.id}',
            )
        except Exception as e:
            self.logger.error(f"Failed to send status update notifications for dispute {dispute.id}: {e}")
    
    def _send_resolution_notifications(
        self,
        dispute: Dispute,
        resolved_by
    ):
        """إرسال إشعارات عند حل النزاع"""
        try:
            # إشعار للعميل
            send_notification_task.delay(
                recipient_id=dispute.customer.id,
                title='تم حل النزاع',
                body=f'تم حل النزاع على طلب #{dispute.order.order_number or str(dispute.order.id)}. القرار: {dispute.get_resolution_display()}',
                category='dispute_resolved',
                priority=2,
                channels=['websocket', 'push', 'email'],
                data={
                    'dispute_id': str(dispute.id),
                    'order_id': str(dispute.order.id),
                    'resolution': dispute.resolution,
                    'resolution_label': dispute.get_resolution_display(),
                },
                action_url=f'/orders/{dispute.order.id}/disputes/{dispute.id}',
            )
            
            # إشعار للمورد
            send_notification_task.delay(
                recipient_id=dispute.vendor.owner.id,
                title='تم حل النزاع',
                body=f'تم حل النزاع على طلب #{dispute.order.order_number or str(dispute.order.id)}. القرار: {dispute.get_resolution_display()}',
                category='dispute_resolved',
                priority=2,
                channels=['websocket', 'push'],
                data={
                    'dispute_id': str(dispute.id),
                    'order_id': str(dispute.order.id),
                    'resolution': dispute.resolution,
                    'resolution_label': dispute.get_resolution_display(),
                },
                action_url=f'/vendor/disputes/{dispute.id}',
            )
        except Exception as e:
            self.logger.error(f"Failed to send resolution notifications for dispute {dispute.id}: {e}")
    
    def get_dispute_statistics(self, vendor_id: Optional[UUID] = None) -> Dict:
        """
        الحصول على إحصائيات النزاعات
        
        Args:
            vendor_id: معرف المورد (اختياري)
        
        Returns:
            Dict: إحصائيات النزاعات
        """
        queryset = Dispute.objects.all()
        
        if vendor_id:
            from apps.stores.models import Store
            vendor = Store.objects.get(id=vendor_id)
            queryset = queryset.filter(vendor=vendor)
        
        total = queryset.count()
        pending = queryset.filter(status=DisputeStatus.PENDING).count()
        under_review = queryset.filter(status=DisputeStatus.UNDER_REVIEW).count()
        resolved = queryset.filter(status=DisputeStatus.RESOLVED).count()
        closed = queryset.filter(status=DisputeStatus.CLOSED).count()
        
        # إحصائيات القرارات
        customer_wins = queryset.filter(resolution=DisputeResolution.CUSTOMER_WIN).count()
        vendor_wins = queryset.filter(resolution=DisputeResolution.VENDOR_WIN).count()
        refunds = queryset.filter(resolution__in=[
            DisputeResolution.FULL_REFUND,
            DisputeResolution.PARTIAL_REFUND
        ]).count()
        
        return {
            'total': total,
            'pending': pending,
            'under_review': under_review,
            'resolved': resolved,
            'closed': closed,
            'customer_wins': customer_wins,
            'vendor_wins': vendor_wins,
            'refunds': refunds,
            'resolution_rate': (resolved / total * 100) if total > 0 else 0,
        }

