"""
نموذج الشحنات (Shipments) - نظام القوافل
==========================================

يدعم تقسيم الطلب الواحد إلى عدة شحنات، كل شحنة مع سائق مختلف
"""

import uuid
from decimal import Decimal
from django.conf import settings
from django.contrib.gis.db import models as gis_models
from django.db import models
from django.utils import timezone
from django.utils.translation import gettext_lazy as _


class ShipmentStatus(models.TextChoices):
    """حالات الشحنة"""
    PENDING = 'pending', _('قيد الانتظار')
    ASSIGNED = 'assigned', _('تم التعيين')
    PICKED_UP = 'picked_up', _('تم الاستلام')
    IN_TRANSIT = 'in_transit', _('في الطريق')
    ARRIVED = 'arrived', _('وصل الوجهة')
    DELIVERED = 'delivered', _('تم التسليم')
    FAILED = 'failed', _('فشل التوصيل')
    CANCELLED = 'cancelled', _('ملغي')
    RETURNED = 'returned', _('مرتجع')


class Shipment(models.Model):
    """
    نموذج الشحنة
    
    يمثل جزء من الطلب يتم إرساله مع سائق معين
    مثال: طلب 1000 كيس أسمنت → شحنة 1: 300 كيس مع أحمد، شحنة 2: 300 كيس مع محمد
    """
    
    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False
    )
    
    # الطلب الأصلي
    order = models.ForeignKey(
        'orders.Order',
        on_delete=models.CASCADE,
        related_name='shipments',
        verbose_name=_('الطلب')
    )
    
    # رقم الشحنة (مثل: SH-001, SH-002)
    shipment_number = models.CharField(
        max_length=20,
        unique=True,
        verbose_name=_('رقم الشحنة')
    )
    
    # السائق
    driver = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='shipments',
        verbose_name=_('السائق')
    )
    
    # سائق خارجي (إذا لم يكن من النظام)
    external_driver_name = models.CharField(
        max_length=100,
        blank=True,
        verbose_name=_('اسم السائق الخارجي')
    )
    external_driver_phone = models.CharField(
        max_length=20,
        blank=True,
        verbose_name=_('هاتف السائق الخارجي')
    )
    external_driver_vehicle = models.CharField(
        max_length=100,
        blank=True,
        verbose_name=_('مركبة السائق الخارجي')
    )
    
    # الحالة
    status = models.CharField(
        max_length=20,
        choices=ShipmentStatus.choices,
        default=ShipmentStatus.PENDING,
        verbose_name=_('الحالة')
    )
    
    # العناصر المرسلة في هذه الشحنة
    # سنستخدم JSONField لتخزين قائمة العناصر والكميات
    items = models.JSONField(
        default=list,
        verbose_name=_('العناصر')
    )
    # مثال: [{"item_id": "uuid", "quantity": 300, "product_name": "أسمنت"}]
    
    # الموقع الحالي
    current_location = gis_models.PointField(
        null=True,
        blank=True,
        srid=4326,
        verbose_name=_('الموقع الحالي')
    )
    last_location_update = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name=_('آخر تحديث للموقع')
    )
    
    # التوقيتات
    assigned_at = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name=_('وقت التعيين')
    )
    picked_up_at = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name=_('وقت الاستلام')
    )
    in_transit_at = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name=_('وقت بدء النقل')
    )
    arrived_at = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name=_('وقت الوصول')
    )
    delivered_at = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name=_('وقت التسليم')
    )
    
    # الملاحظات
    notes = models.TextField(
        blank=True,
        verbose_name=_('ملاحظات')
    )
    
    # التتبع
    tracking_number = models.CharField(
        max_length=50,
        blank=True,
        unique=True,
        verbose_name=_('رقم التتبع')
    )
    
    # Timestamps
    created_at = models.DateTimeField(
        auto_now_add=True,
        verbose_name=_('تاريخ الإنشاء')
    )
    updated_at = models.DateTimeField(
        auto_now=True,
        verbose_name=_('تاريخ التحديث')
    )
    
    class Meta:
        verbose_name = _('شحنة')
        verbose_name_plural = _('شحنات')
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['order', 'status']),
            models.Index(fields=['driver', 'status']),
            models.Index(fields=['shipment_number']),
        ]
    
    def __str__(self):
        return f'{self.shipment_number} - {self.order.order_number}'
    
    def save(self, *args, **kwargs):
        # توليد رقم الشحنة تلقائياً
        if not self.shipment_number:
            order_shipments_count = Shipment.objects.filter(order=self.order).count()
            self.shipment_number = f"{self.order.order_number}-SH{order_shipments_count + 1:03d}"
        
        # توليد رقم التتبع
        if not self.tracking_number:
            self.tracking_number = f"TRK-{self.id.hex[:8].upper()}"
        
        super().save(*args, **kwargs)
    
    def get_total_quantity(self):
        """إجمالي الكمية في الشحنة"""
        return sum(item.get('quantity', 0) for item in self.items)
    
    def is_external_driver(self):
        """هل السائق خارجي؟"""
        return bool(self.external_driver_name and not self.driver)
    
    def get_driver_name(self):
        """اسم السائق (داخلي أو خارجي)"""
        if self.driver:
            return self.driver.get_full_name()
        return self.external_driver_name or 'غير محدد'
    
    def get_driver_phone(self):
        """هاتف السائق"""
        if self.driver:
            return self.driver.phone_number
        return self.external_driver_phone or ''
    
    def get_driver_vehicle(self):
        """مركبة السائق"""
        if self.driver and hasattr(self.driver, 'driver_profile'):
            return self.driver.driver_profile.vehicle_plate or ''
        return self.external_driver_vehicle or ''


class ShipmentItem(models.Model):
    """
    عناصر الشحنة
    
    يربط بين OrderItem و Shipment مع تحديد الكمية المرسلة
    """
    
    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False
    )
    
    shipment = models.ForeignKey(
        Shipment,
        on_delete=models.CASCADE,
        related_name='shipment_items',
        verbose_name=_('الشحنة')
    )
    
    order_item = models.ForeignKey(
        'orders.OrderItem',
        on_delete=models.CASCADE,
        related_name='shipment_items',
        verbose_name=_('عنصر الطلب')
    )
    
    # الكمية المرسلة في هذه الشحنة
    quantity = models.PositiveIntegerField(
        verbose_name=_('الكمية')
    )
    
    # Timestamps
    created_at = models.DateTimeField(
        auto_now_add=True,
        verbose_name=_('تاريخ الإنشاء')
    )
    
    class Meta:
        verbose_name = _('عنصر الشحنة')
        verbose_name_plural = _('عناصر الشحنات')
        unique_together = [['shipment', 'order_item']]
    
    def __str__(self):
        return f'{self.shipment.shipment_number} - {self.order_item.product_name} x{self.quantity}'



