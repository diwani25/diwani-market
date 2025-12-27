"""
نماذج نظام المناقصات (RFQ/Tenders)
===================================

نظام ذكي للمناقصات والعطاءات:
- TenderRequest: طلب المناقصة من العميل
- TenderProposal: عرض السعر من المورد
- Smart Matching: توجيه ذكي للموردين المناسبين
"""

import uuid
from decimal import Decimal
from typing import Optional

from django.conf import settings
from django.contrib.gis.db import models as gis_models
from django.db import models
from django.utils import timezone
from django.utils.translation import gettext_lazy as _


# =============================================
# Enums
# =============================================

class TenderStatus(models.TextChoices):
    """حالات المناقصة"""
    DRAFT = 'draft', _('مسودة')
    OPEN = 'open', _('مفتوحة')
    CLOSED = 'closed', _('مغلقة')
    AWARDED = 'awarded', _('تم منحها')
    CANCELLED = 'cancelled', _('ملغاة')


class ProposalStatus(models.TextChoices):
    """حالات العرض"""
    PENDING = 'pending', _('قيد المراجعة')
    AWAITING_PAYMENT = 'awaiting_payment', _('بانتظار الدفع')
    ACCEPTED = 'accepted', _('مقبول')
    REJECTED = 'rejected', _('مرفوض')
    WITHDRAWN = 'withdrawn', _('منسحب')
    EXPIRED = 'expired', _('منتهي الصلاحية')


# =============================================
# TenderRequest Model
# =============================================

class TenderRequest(models.Model):
    """
    طلب المناقصة (RFQ)
    
    العميل ينشر طلباً معقداً (مثل: "مطلوب خرسانة وحديد لفيلا 400م")
    والنظام يوجهه للموردين المناسبين فقط
    """
    
    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False
    )
    
    # العميل
    customer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='tender_requests',
        verbose_name=_('العميل')
    )
    
    # العنوان والوصف
    title = models.CharField(
        _('العنوان'),
        max_length=200,
        help_text=_('مثال: "مطلوب خرسانة وحديد لفيلا 400م"')
    )
    description = models.TextField(
        _('الوصف التفصيلي'),
        help_text=_('تفاصيل المشروع والمتطلبات')
    )
    
    # الموقع الجغرافي (PostGIS)
    location = gis_models.PointField(
        _('موقع المشروع'),
        srid=4326,
        help_text=_('موقع المشروع على الخريطة')
    )
    location_address = models.TextField(
        _('عنوان المشروع'),
        help_text=_('العنوان النصي للموقع')
    )
    city = models.CharField(
        _('المدينة'),
        max_length=100
    )
    district = models.CharField(
        _('الحي'),
        max_length=100,
        blank=True
    )
    
    # التصنيفات (للتوجيه الذكي)
    categories = models.ManyToManyField(
        'products.Category',
        related_name='tender_requests',
        verbose_name=_('التصنيفات'),
        help_text=_('التصنيفات المرتبطة بالطلب (مثل: خرسانة، حديد)')
    )
    
    # الميزانية
    budget_min = models.DecimalField(
        _('الحد الأدنى للميزانية'),
        max_digits=12,
        decimal_places=2,
        null=True,
        blank=True,
        help_text=_('الحد الأدنى للميزانية (اختياري)')
    )
    budget_max = models.DecimalField(
        _('الحد الأقصى للميزانية'),
        max_digits=12,
        decimal_places=2,
        null=True,
        blank=True,
        help_text=_('الحد الأقصى للميزانية (اختياري)')
    )
    
    # المواعيد
    deadline = models.DateTimeField(
        _('موعد إغلاق المناقصة'),
        help_text=_('آخر موعد لتقديم العروض')
    )
    expected_start_date = models.DateField(
        _('تاريخ البدء المتوقع'),
        null=True,
        blank=True
    )
    expected_end_date = models.DateField(
        _('تاريخ الانتهاء المتوقع'),
        null=True,
        blank=True
    )
    
    # الملفات المرفقة
    attachments = models.JSONField(
        _('الملفات المرفقة'),
        default=list,
        blank=True,
        help_text=_('قائمة بمسارات الملفات المرفقة (PDF, CAD, etc.)')
    )
    
    # الحالة
    status = models.CharField(
        _('الحالة'),
        max_length=20,
        choices=TenderStatus.choices,
        default=TenderStatus.DRAFT
    )
    
    # الإحصائيات
    views_count = models.PositiveIntegerField(
        _('عدد المشاهدات'),
        default=0
    )
    proposals_count = models.PositiveIntegerField(
        _('عدد العروض'),
        default=0
    )
    
    # التواريخ
    created_at = models.DateTimeField(
        _('تاريخ الإنشاء'),
        auto_now_add=True
    )
    updated_at = models.DateTimeField(
        _('تاريخ التحديث'),
        auto_now=True
    )
    published_at = models.DateTimeField(
        _('تاريخ النشر'),
        null=True,
        blank=True
    )
    closed_at = models.DateTimeField(
        _('تاريخ الإغلاق'),
        null=True,
        blank=True
    )
    
    class Meta:
        db_table = 'tenders_tenderrequest'
        verbose_name = _('طلب مناقصة')
        verbose_name_plural = _('طلبات المناقصات')
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['status', '-created_at']),
            models.Index(fields=['customer', '-created_at']),
            models.Index(fields=['deadline']),
            models.Index(fields=['city']),
        ]
    
    def __str__(self):
        return f'{self.title} - {self.customer}'
    
    def save(self, *args, **kwargs):
        # تحديث published_at عند تغيير الحالة إلى OPEN
        if self.status == TenderStatus.OPEN and not self.published_at:
            self.published_at = timezone.now()
        
        # تحديث closed_at عند تغيير الحالة إلى CLOSED
        if self.status == TenderStatus.CLOSED and not self.closed_at:
            self.closed_at = timezone.now()
        
        super().save(*args, **kwargs)
    
    @property
    def is_open(self) -> bool:
        """هل المناقصة مفتوحة؟"""
        return self.status == TenderStatus.OPEN and timezone.now() < self.deadline
    
    @property
    def is_expired(self) -> bool:
        """هل انتهت المناقصة؟"""
        return timezone.now() >= self.deadline
    
    def increment_views(self):
        """زيادة عدد المشاهدات"""
        self.views_count += 1
        self.save(update_fields=['views_count'])
    
    def increment_proposals(self):
        """زيادة عدد العروض"""
        self.proposals_count += 1
        self.save(update_fields=['proposals_count'])


# =============================================
# TenderProposal Model
# =============================================

class TenderProposal(models.Model):
    """
    عرض السعر (Proposal)
    
    المورد يقدم عرض سعر للمناقصة
    """
    
    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False
    )
    
    # العلاقات
    tender = models.ForeignKey(
        TenderRequest,
        on_delete=models.CASCADE,
        related_name='proposals',
        verbose_name=_('المناقصة')
    )
    vendor = models.ForeignKey(
        'stores.Store',
        on_delete=models.CASCADE,
        related_name='tender_proposals',
        verbose_name=_('المورد')
    )
    
    # السعر والعرض
    price = models.DecimalField(
        _('السعر المقترح'),
        max_digits=12,
        decimal_places=2,
        help_text=_('السعر الإجمالي المقترح')
    )
    currency = models.CharField(
        _('العملة'),
        max_length=3,
        default='SAR'
    )
    
    # التفاصيل
    notes = models.TextField(
        _('ملاحظات'),
        blank=True,
        help_text=_('تفاصيل إضافية عن العرض (مثل: "شامل الضريبة والتوصيل")')
    )
    
    # الملفات المرفقة
    attachments = models.JSONField(
        _('الملفات المرفقة'),
        default=list,
        blank=True,
        help_text=_('ملفات عرض السعر (PDF, etc.)')
    )
    
    # الحالة
    status = models.CharField(
        _('الحالة'),
        max_length=20,
        choices=ProposalStatus.choices,
        default=ProposalStatus.PENDING
    )
    
    # صلاحية العرض (لحل مشكلة تقلب الأسعار)
    expiry_hours = models.PositiveIntegerField(
        _('صلاحية العرض (ساعات)'),
        default=72,
        help_text=_('عدد الساعات التي يبقى فيها العرض صالحاً (افتراضي: 72 ساعة = 3 أيام)')
    )
    expires_at = models.DateTimeField(
        _('تاريخ انتهاء الصلاحية'),
        null=True,
        blank=True,
        help_text=_('تاريخ انتهاء صلاحية العرض (يتم حسابه تلقائياً من expiry_hours)')
    )
    
    # حجز المخزون المشروط
    reserve_inventory = models.BooleanField(
        _('حجز المخزون'),
        default=False,
        help_text=_('هل تريد حجز الكمية المطلوبة لهذا العرض؟ (إذا انتهت الصلاحية، يعود المخزون تلقائياً)')
    )
    reserved_quantity = models.JSONField(
        _('الكميات المحجوزة'),
        default=dict,
        blank=True,
        help_text=_('تفاصيل الكميات المحجوزة (product_id: quantity)')
    )

    # ✅ [FIX] حقول ضريبية صريحة بدلاً من التخمين
    is_tax_inclusive = models.BooleanField(
        default=False,
        verbose_name=_('السعر شامل الضريبة')
    )
    tax_percentage = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        default=15.00,
        verbose_name=_('نسبة الضريبة وقت العرض')
    )
    
    # التواريخ
    created_at = models.DateTimeField(
        _('تاريخ الإنشاء'),
        auto_now_add=True
    )
    updated_at = models.DateTimeField(
        _('تاريخ التحديث'),
        auto_now=True
    )
    submitted_at = models.DateTimeField(
        _('تاريخ التقديم'),
        auto_now_add=True
    )
    
    class Meta:
        db_table = 'tenders_tenderproposal'
        verbose_name = _('عرض مناقصة')
        verbose_name_plural = _('عروض المناقصات')
        ordering = ['-created_at']
        unique_together = ['tender', 'vendor']  # مورد واحد = عرض واحد لكل مناقصة
        indexes = [
            models.Index(fields=['tender', '-created_at']),
            models.Index(fields=['vendor', '-created_at']),
            models.Index(fields=['status']),
        ]
    
    def __str__(self):
        return f'{self.vendor.name} - {self.tender.title} - {self.price} {self.currency}'
    
    def save(self, *args, **kwargs):
        is_new = self.pk is None
        
        # حساب تاريخ انتهاء الصلاحية عند الإنشاء
        if is_new and not self.expires_at:
            from django.utils import timezone
            from datetime import timedelta
            self.expires_at = timezone.now() + timedelta(hours=self.expiry_hours)
        
        super().save(*args, **kwargs)
        
        # زيادة عدد العروض في المناقصة عند إنشاء عرض جديد
        if is_new:
            self.tender.increment_proposals()
            
            # حجز المخزون إذا طلب المورد ذلك
            if self.reserve_inventory:
                self._reserve_inventory()
    
    @property
    def is_accepted(self) -> bool:
        """هل تم قبول العرض؟"""
        return self.status == ProposalStatus.ACCEPTED
    
    @property
    def is_awaiting_payment(self) -> bool:
        """هل العرض بانتظار الدفع؟"""
        return self.status == ProposalStatus.AWAITING_PAYMENT
    
    @property
    def is_expired(self) -> bool:
        """هل انتهت صلاحية العرض؟"""
        if not self.expires_at:
            return False
        from django.utils import timezone
        return timezone.now() > self.expires_at
    
    def mark_awaiting_payment(self):
        """
        وضع العرض في حالة انتظار الدفع
        
        ⚠️ CRITICAL: هذه الحالة الوسيطة تمنع "العرض المعلق"
        العرض لا يتحول إلى ACCEPTED إلا بعد الدفع الناجح
        """
        self.status = ProposalStatus.AWAITING_PAYMENT
        self.save(update_fields=['status'])
        
        # رفض باقي العروض (لكن يمكن إعادة فتحها إذا فشل الدفع)
        TenderProposal.objects.filter(
            tender=self.tender,
            status=ProposalStatus.PENDING
        ).exclude(id=self.id).update(status=ProposalStatus.REJECTED)
    
    def accept(self):
        """
        قبول العرض نهائياً (بعد الدفع الناجح)
        
        ⚠️ CRITICAL: يتم استدعاؤها فقط من payment webhook
        """
        self.status = ProposalStatus.ACCEPTED
        self.save(update_fields=['status'])
        
        # تحديث حالة المناقصة إلى AWARDED
        self.tender.status = TenderStatus.AWARDED
        self.tender.save(update_fields=['status'])
    
    def revert_to_pending(self):
        """
        إعادة العرض إلى PENDING (عند فشل الدفع أو انتهاء الوقت)
        
        ⚠️ CRITICAL: يسمح بإعادة فتح المناقصة للعروض الأخرى
        """
        self.status = ProposalStatus.PENDING
        self.save(update_fields=['status'])
        
        # إعادة فتح المناقصة
        if self.tender.status == TenderStatus.AWARDED:
            self.tender.status = TenderStatus.OPEN
            self.tender.save(update_fields=['status'])
        
        # إعادة العروض المرفوضة إلى PENDING (إن لم تنته صلاحيتها)
        TenderProposal.objects.filter(
            tender=self.tender,
            status=ProposalStatus.REJECTED
        ).exclude(id=self.id).update(status=ProposalStatus.PENDING)
    
    def _reserve_inventory(self):
        """
        حجز المخزون المشروط للعرض باستخدام Redis
        
        ✅ [FIX] تفعيل الحجز الفعلي لمنع تضارب الطلبات
        """
        from apps.products.services import inventory_service
        from decimal import Decimal
        
        if not self.reserved_quantity:
            return True
            
        success = True
        reserved_items = []
        
        for product_id, quantity in self.reserved_quantity.items():
            if inventory_service.reserve_stock(product_id, Decimal(str(quantity))):
                reserved_items.append((product_id, quantity))
            else:
                success = False
                break
        
        if not success:
            # إذا فشل حجز أحد العناصر، نحرر ما تم حجزه سابقاً في هذه المحاولة
            for p_id, q in reserved_items:
                inventory_service.release_stock(p_id, Decimal(str(q)))
            return False
        return True
    
    def _release_inventory(self):
        """
        إطلاق المخزون المحجوز
        """
        from apps.products.services import inventory_service
        from decimal import Decimal
        
        if not self.reserved_quantity:
            return
            
        for product_id, quantity in self.reserved_quantity.items():
            inventory_service.release_stock(product_id, Decimal(str(quantity)))
    
    def reject(self):
        """رفض العرض"""
        self.status = ProposalStatus.REJECTED
        self.save(update_fields=['status'])
    
    def withdraw(self):
        """سحب العرض"""
        self.status = ProposalStatus.WITHDRAWN
        self.save(update_fields=['status'])


