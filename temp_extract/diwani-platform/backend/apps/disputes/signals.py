"""
Signals لنظام النزاعات
=====================
"""

from django.db.models.signals import post_save
from django.dispatch import receiver
from django.utils import timezone

from .models import Dispute, DisputeStatus
from apps.notifications.tasks import send_notification_task


@receiver(post_save, sender=Dispute)
def handle_dispute_created(sender, instance: Dispute, created, **kwargs):
    """معالجة إنشاء نزاع جديد"""
    if created:
        # إرسال إشعار للمورد
        try:
            send_notification_task.delay(
                recipient_id=instance.vendor.owner.id,
                title='تم رفع نزاع جديد',
                body=f'تم رفع نزاع جديد على طلب #{instance.order.order_number or str(instance.order.id)}',
                category='dispute_created',
                priority=3,  # High priority
                channels=['websocket', 'push'],
                data={
                    'dispute_id': str(instance.id),
                    'order_id': str(instance.order.id),
                    'order_number': instance.order.order_number or str(instance.order.id),
                },
                action_url=f'/vendor/disputes/{instance.id}',
            )
        except Exception as e:
            # Log error but don't fail
            import logging
            logger = logging.getLogger(__name__)
            logger.error(f"Failed to send notification for dispute {instance.id}: {e}")
        
        # تحديث حالة الطلب إلى DISPUTED (إذا لم تكن كذلك)
        if instance.order.status != 'disputed':
            # Note: OrderStatus doesn't have DISPUTED, so we'll add a note instead
            pass


@receiver(post_save, sender=Dispute)
def handle_dispute_resolved(sender, instance: Dispute, **kwargs):
    """معالجة حل نزاع"""
    if instance.status == DisputeStatus.RESOLVED and instance.resolved_at:
        # إرسال إشعار للعميل
        try:
            send_notification_task.delay(
                recipient_id=instance.customer.id,
                title='تم حل النزاع',
                body=f'تم حل النزاع على طلب #{instance.order.order_number or str(instance.order.id)}',
                category='dispute_resolved',
                priority=2,
                channels=['websocket', 'push', 'email'],
                data={
                    'dispute_id': str(instance.id),
                    'order_id': str(instance.order.id),
                    'order_number': instance.order.order_number or str(instance.order.id),
                    'resolution': instance.resolution,
                },
                action_url=f'/orders/{instance.order.id}/disputes/{instance.id}',
            )
        except Exception as e:
            import logging
            logger = logging.getLogger(__name__)
            logger.error(f"Failed to send notification for dispute resolution {instance.id}: {e}")



