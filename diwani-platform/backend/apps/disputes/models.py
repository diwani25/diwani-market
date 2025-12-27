"""
نماذج نظام النزاعات
===================

يدعم:
- رفع نزاع على طلب
- إدارة النزاعات من قبل الإدارة
- تتبع حالة النزاع
- رفع الملفات والأدلة
"""

import uuid
from django.conf import settings
from django.db import models
from django.utils import timezone


class DisputeType(models.TextChoices):
    """أنواع النزاعات"""
    ORDER_QUALITY = 'order_quality', 'جودة الطلب'
    ORDER_DAMAGE = 'order_damage', 'تلف الطلب'
    ORDER_MISSING = 'order_missing', 'نقص في الطلب'
    DELIVERY_DELAY = 'delivery_delay', 'تأخير التوصيل'
    DELIVERY_DAMAGE = 'delivery_damage', 'تلف أثناء التوصيل'
    PAYMENT_ISSUE = 'payment_issue', 'مشكلة في الدفع'
    REFUND_ISSUE = 'refund_issue', 'مشكلة في الاسترداد'
    VENDOR_BEHAVIOR = 'vendor_behavior', 'سلوك المورد'
    OTHER = 'other', 'أخرى'


class DisputeStatus(models.TextChoices):
    """حالات النزاع"""
    PENDING = 'pending', 'قيد المراجعة'
    UNDER_REVIEW = 'under_review', 'قيد التحقيق'
    RESOLVED = 'resolved', 'تم الحل'
    CLOSED = 'closed', 'مغلق'
    REJECTED = 'rejected', 'مرفوض'


class DisputePriority(models.TextChoices):
    """أولويات النزاع"""
    LOW = 'low', 'منخفضة'
    MEDIUM = 'medium', 'متوسطة'
    HIGH = 'high', 'عالية'
    URGENT = 'urgent', 'عاجلة'


class DisputeResolution(models.TextChoices):
    """قرارات النزاع"""
    CUSTOMER_WIN = 'customer_win', 'لصالح العميل'
    VENDOR_WIN = 'vendor_win', 'لصالح المورد'
    PARTIAL_REFUND = 'partial_refund', 'استرداد جزئي'
    FULL_REFUND = 'full_refund', 'استرداد كامل'
    REPLACEMENT = 'replacement', 'استبدال'
    NO_ACTION = 'no_action', 'لا إجراء'


class Dispute(models.Model):
    """
    نموذج النزاع
    
    يمثل نزاعاً على طلب بين العميل والمورد
    """
    
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    
    # الطلب المرتبط
    order = models.ForeignKey(
        'orders.Order',
        on_delete=models.CASCADE,
        related_name='disputes',
        verbose_name='الطلب'
    )
    
    # الأطراف
    customer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='disputes_as_customer',
        verbose_name='العميل'
    )
    vendor = models.ForeignKey(
        'stores.Store',
        on_delete=models.CASCADE,
        related_name='disputes',
        verbose_name='المورد'
    )
    
    # نوع النزاع
    dispute_type = models.CharField(
        max_length=50,
        choices=DisputeType.choices,
        verbose_name='نوع النزاع'
    )
    
    # الحالة
    status = models.CharField(
        max_length=20,
        choices=DisputeStatus.choices,
        default=DisputeStatus.PENDING,
        verbose_name='الحالة'
    )
    
    # الأولوية
    priority = models.CharField(
        max_length=20,
        choices=DisputePriority.choices,
        default=DisputePriority.MEDIUM,
        verbose_name='الأولوية'
    )
    
    # الوصف
    title = models.CharField(
        max_length=200,
        verbose_name='عنوان النزاع'
    )
    description = models.TextField(
        verbose_name='وصف النزاع'
    )
    
    # القرار
    resolution = models.CharField(
        max_length=50,
        choices=DisputeResolution.choices,
        null=True,
        blank=True,
        verbose_name='القرار'
    )
    resolution_notes = models.TextField(
        blank=True,
        verbose_name='ملاحظات القرار'
    )
    resolved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='resolved_disputes',
        verbose_name='حل بواسطة'
    )
    resolved_at = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name='تاريخ الحل'
    )
    
    # التواريخ
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='تاريخ الإنشاء')
    updated_at = models.DateTimeField(auto_now=True, verbose_name='تاريخ التحديث')
    
    class Meta:
        verbose_name = 'نزاع'
        verbose_name_plural = 'النزاعات'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['order', 'status']),
            models.Index(fields=['customer', 'status']),
            models.Index(fields=['vendor', 'status']),
            models.Index(fields=['status', 'priority']),
        ]
    
    def __str__(self):
        return f"نزاع #{self.id} - {self.title}"
    
    def resolve(self, resolution: str, notes: str, resolved_by):
        """حل النزاع"""
        self.resolution = resolution
        self.resolution_notes = notes
        self.resolved_by = resolved_by
        self.resolved_at = timezone.now()
        self.status = DisputeStatus.RESOLVED
        self.save(update_fields=['resolution', 'resolution_notes', 'resolved_by', 'resolved_at', 'status', 'updated_at'])


class DisputeEvidence(models.Model):
    """
    أدلة النزاع
    
    الملفات والصور المرتبطة بالنزاع
    """
    
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    
    dispute = models.ForeignKey(
        Dispute,
        on_delete=models.CASCADE,
        related_name='evidence',
        verbose_name='النزاع'
    )
    
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='dispute_evidence',
        verbose_name='رفع بواسطة'
    )
    
    file = models.FileField(
        upload_to='disputes/evidence/%Y/%m/',
        verbose_name='الملف'
    )
    file_type = models.CharField(
        max_length=50,
        blank=True,
        verbose_name='نوع الملف'
    )
    description = models.TextField(
        blank=True,
        verbose_name='وصف الملف'
    )
    
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='تاريخ الرفع')
    
    class Meta:
        verbose_name = 'دليل النزاع'
        verbose_name_plural = 'أدلة النزاعات'
        ordering = ['-created_at']
    
    def __str__(self):
        return f"دليل {self.dispute.id} - {self.file.name}"


class DisputeMessage(models.Model):
    """
    رسائل النزاع
    
    الرسائل المتبادلة بين الأطراف والإدارة
    """
    
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    
    dispute = models.ForeignKey(
        Dispute,
        on_delete=models.CASCADE,
        related_name='messages',
        verbose_name='النزاع'
    )
    
    sender = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='dispute_messages',
        verbose_name='المرسل'
    )
    
    message = models.TextField(
        verbose_name='الرسالة'
    )
    
    is_internal = models.BooleanField(
        default=False,
        verbose_name='رسالة داخلية',
        help_text='إذا كانت True، لا يراها إلا الإدارة'
    )
    
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='تاريخ الإرسال')
    
    class Meta:
        verbose_name = 'رسالة النزاع'
        verbose_name_plural = 'رسائل النزاعات'
        ordering = ['created_at']
    
    def __str__(self):
        return f"رسالة {self.dispute.id} - {self.sender}"



