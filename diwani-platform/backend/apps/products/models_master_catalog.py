"""
نماذج الكتالوج الموحد والقوالب الديناميكية
==========================================

1. MasterProduct: المنتجات القياسية في الكتالوج الموحد
2. CategoryAttribute: السمات الديناميكية لكل فئة
3. AttributeTemplate: قوالب القيم للسمات
4. MasterProductLink: ربط منتج المورد بالكتالوج الموحد
"""

import uuid
from decimal import Decimal
from django.db import models
from django.utils.translation import gettext_lazy as _
from django.core.validators import MinValueValidator, MaxValueValidator


# =============================================
# Master Product (الكتالوج الموحد)
# =============================================

class MasterProduct(models.Model):
    """
    منتج قياسي في الكتالوج الموحد
    
    هذا المنتج يحتوي على:
    - المواصفات القياسية
    - الصور القياسية
    - الوصف القياسي
    
    المورد يربط منتجه بهذا المنتج القياسي
    """
    
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    
    # التصنيف
    category = models.ForeignKey(
        'products.Category',
        on_delete=models.PROTECT,
        related_name='master_products',
        verbose_name=_('القسم')
    )
    
    # المعلومات الأساسية
    name = models.CharField(_('اسم المنتج'), max_length=200)
    name_en = models.CharField(_('الاسم بالإنجليزية'), max_length=200, blank=True)
    slug = models.SlugField(_('الرابط'), max_length=220, unique=True, blank=True)
    
    # الوصف القياسي
    short_description = models.CharField(_('وصف قصير'), max_length=300, blank=True)
    description = models.TextField(_('الوصف الكامل'), blank=True)
    
    # الصور القياسية
    image = models.ImageField(_('الصورة الرئيسية'), upload_to='master_products/', blank=True)
    
    # الماركة/الشركة المصنعة
    brand = models.CharField(_('الماركة'), max_length=100, blank=True)
    manufacturer = models.CharField(_('الشركة المصنعة'), max_length=100, blank=True)
    
    # الوحدة القياسية
    standard_unit = models.CharField(_('الوحدة القياسية'), max_length=20, default='piece')
    
    # الحالة
    is_active = models.BooleanField(_('نشط'), default=True)
    is_verified = models.BooleanField(_('موثق'), default=False)  # تم التحقق من المواصفات
    
    # إحصائيات
    linked_products_count = models.PositiveIntegerField(_('عدد المنتجات المرتبطة'), default=0)
    
    created_at = models.DateTimeField(_('تاريخ الإنشاء'), auto_now_add=True)
    updated_at = models.DateTimeField(_('تاريخ التحديث'), auto_now=True)
    
    class Meta:
        verbose_name = _('منتج قياسي')
        verbose_name_plural = _('المنتجات القياسية')
        ordering = ['name']
        indexes = [
            models.Index(fields=['category', 'is_active']),
            models.Index(fields=['slug']),
        ]
    
    def __str__(self):
        return self.name
    
    def save(self, *args, **kwargs):
        from django.utils.text import slugify
        if not self.slug:
            self.slug = slugify(self.name_en or self.name, allow_unicode=True)
        super().save(*args, **kwargs)


# =============================================
# Master Product Specification
# =============================================

class MasterProductSpecification(models.Model):
    """مواصفات المنتج القياسي"""
    
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    
    master_product = models.ForeignKey(
        MasterProduct,
        on_delete=models.CASCADE,
        related_name='specifications',
        verbose_name=_('المنتج القياسي')
    )
    
    attribute = models.ForeignKey(
        'products.CategoryAttribute',
        on_delete=models.PROTECT,
        related_name='master_specifications',
        verbose_name=_('السمة')
    )
    
    value = models.CharField(_('القيمة'), max_length=200)
    unit = models.CharField(_('الوحدة'), max_length=50, blank=True)
    sort_order = models.PositiveIntegerField(_('الترتيب'), default=0)
    
    class Meta:
        verbose_name = _('مواصفة منتج قياسي')
        verbose_name_plural = _('مواصفات المنتجات القياسية')
        ordering = ['sort_order']
        unique_together = [['master_product', 'attribute']]
    
    def __str__(self):
        return f"{self.master_product.name} - {self.attribute.name}: {self.value}"


# =============================================
# Category Attribute (السمات الديناميكية)
# =============================================

class CategoryAttribute(models.Model):
    """
    سمة ديناميكية للفئة
    
    مثال:
    - فئة "أدوات صحية" -> سمة "قطر الماسورة" (20mm, 25mm, 32mm)
    - فئة "بلك" -> سمة "المقاس" (20x40x20, 15x40x20)
    """
    
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    
    category = models.ForeignKey(
        'products.Category',
        on_delete=models.CASCADE,
        related_name='attributes',
        verbose_name=_('القسم')
    )
    
    name = models.CharField(_('اسم السمة'), max_length=100)
    name_en = models.CharField(_('الاسم بالإنجليزية'), max_length=100, blank=True)
    description = models.TextField(_('الوصف'), blank=True)
    
    # نوع السمة
    attribute_type = models.CharField(
        _('نوع السمة'),
        max_length=20,
        choices=[
            ('text', _('نص حر')),
            ('select', _('اختيار من قائمة')),
            ('multi_select', _('اختيار متعدد')),
            ('number', _('رقم')),
            ('boolean', _('نعم/لا')),
            ('date', _('تاريخ')),
        ],
        default='select'
    )
    
    # هل السمة إجبارية؟
    is_required = models.BooleanField(_('إجباري'), default=False)
    
    # هل تظهر في البحث والفلترة؟
    is_filterable = models.BooleanField(_('قابل للفلترة'), default=True)
    is_searchable = models.BooleanField(_('قابل للبحث'), default=False)
    
    # الترتيب
    sort_order = models.PositiveIntegerField(_('الترتيب'), default=0)
    
    # الحالة
    is_active = models.BooleanField(_('نشط'), default=True)
    
    created_at = models.DateTimeField(_('تاريخ الإنشاء'), auto_now_add=True)
    updated_at = models.DateTimeField(_('تاريخ التحديث'), auto_now=True)
    
    class Meta:
        verbose_name = _('سمة الفئة')
        verbose_name_plural = _('سمات الفئات')
        ordering = ['sort_order', 'name']
        unique_together = [['category', 'name']]
    
    def __str__(self):
        return f"{self.category.name} - {self.name}"


# =============================================
# Attribute Template (قوالب القيم)
# =============================================

class AttributeTemplate(models.Model):
    """
    قالب القيم للسمة
    
    مثال:
    - سمة "قطر الماسورة" -> قيم: [20mm, 25mm, 32mm, 40mm]
    - سمة "المقاس" -> قيم: [20x40x20, 15x40x20, 10x40x20]
    """
    
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    
    attribute = models.ForeignKey(
        CategoryAttribute,
        on_delete=models.CASCADE,
        related_name='templates',
        verbose_name=_('السمة')
    )
    
    value = models.CharField(_('القيمة'), max_length=200)
    value_en = models.CharField(_('القيمة بالإنجليزية'), max_length=200, blank=True)
    
    # ترتيب العرض
    sort_order = models.PositiveIntegerField(_('الترتيب'), default=0)
    
    # الحالة
    is_active = models.BooleanField(_('نشط'), default=True)
    
    created_at = models.DateTimeField(_('تاريخ الإنشاء'), auto_now_add=True)
    
    class Meta:
        verbose_name = _('قالب قيمة')
        verbose_name_plural = _('قوالب القيم')
        ordering = ['sort_order', 'value']
        unique_together = [['attribute', 'value']]
    
    def __str__(self):
        return f"{self.attribute.name}: {self.value}"


# =============================================
# Master Product Link (ربط منتج المورد)
# =============================================

class MasterProductLink(models.Model):
    """
    ربط منتج المورد بالمنتج القياسي
    
    هذا يسمح للمورد بـ:
    1. اختيار منتج قياسي من الكتالوج
    2. إضافة سعره وكميته فقط
    3. تلقائياً يحصل على جميع المواصفات
    """
    
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    
    # منتج المورد
    vendor_product = models.OneToOneField(
        'products.Product',
        on_delete=models.CASCADE,
        related_name='master_link',
        verbose_name=_('منتج المورد')
    )
    
    # المنتج القياسي
    master_product = models.ForeignKey(
        MasterProduct,
        on_delete=models.PROTECT,
        related_name='vendor_links',
        verbose_name=_('المنتج القياسي')
    )
    
    # هل تم المزامنة التلقائية؟
    auto_sync = models.BooleanField(
        _('مزامنة تلقائية'),
        default=True,
        help_text=_('تحديث المواصفات تلقائياً عند تحديث المنتج القياسي')
    )
    
    # تاريخ الربط
    linked_at = models.DateTimeField(_('تاريخ الربط'), auto_now_add=True)
    synced_at = models.DateTimeField(_('آخر مزامنة'), auto_now=True)
    
    class Meta:
        verbose_name = _('ربط منتج قياسي')
        verbose_name_plural = _('روابط المنتجات القياسية')
        indexes = [
            models.Index(fields=['master_product', 'auto_sync']),
        ]
    
    def __str__(self):
        return f"{self.vendor_product.name} -> {self.master_product.name}"
    
    def sync_specifications(self):
        """مزامنة المواصفات من المنتج القياسي"""
        from apps.products.models import ProductSpecification
        
        # حذف المواصفات القديمة
        self.vendor_product.specifications.all().delete()
        
        # نسخ المواصفات من المنتج القياسي
        for master_spec in self.master_product.specifications.all():
            ProductSpecification.objects.create(
                product=self.vendor_product,
                name=master_spec.attribute.name,
                value=master_spec.value,
                unit=master_spec.unit or '',
                sort_order=master_spec.sort_order
            )
        
        # تحديث الوصف إذا كان فارغاً
        if not self.vendor_product.description:
            self.vendor_product.description = self.master_product.description
            self.vendor_product.save(update_fields=['description'])



