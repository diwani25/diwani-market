"""
خدمات الكتالوج الموحد والقوالب الديناميكية
==========================================
"""

from typing import Dict, List, Optional, Any
from django.db import transaction
from django.db.models import Q

from .models import Product, Category, ProductSpecification
from .models_master_catalog import (
    MasterProduct,
    MasterProductSpecification,
    CategoryAttribute,
    AttributeTemplate,
    MasterProductLink
)


class MasterCatalogService:
    """خدمة الكتالوج الموحد"""
    
    @staticmethod
    def search_master_products(
        query: str = '',
        category_id: Optional[str] = None,
        limit: int = 20
    ) -> List[Dict[str, Any]]:
        """
        البحث في الكتالوج الموحد
        
        المورد يكتب "بلك" -> يظهر له قائمة بجميع أنواع البلوك القياسية
        """
        queryset = MasterProduct.objects.filter(is_active=True)
        
        if category_id:
            queryset = queryset.filter(category_id=category_id)
        
        if query:
            queryset = queryset.filter(
                Q(name__icontains=query) |
                Q(name_en__icontains=query) |
                Q(brand__icontains=query) |
                Q(manufacturer__icontains=query)
            )
        
        products = queryset.select_related('category')[:limit]
        
        return [{
            'id': str(p.id),
            'name': p.name,
            'name_en': p.name_en,
            'category': p.category.name,
            'brand': p.brand,
            'manufacturer': p.manufacturer,
            'image': p.image.url if p.image else None,
            'short_description': p.short_description,
            'specifications_count': p.specifications.count(),
        } for p in products]
    
    @staticmethod
    @transaction.atomic
    def link_vendor_product_to_master(
        vendor_product: Product,
        master_product_id: str,
        auto_sync: bool = True
    ) -> MasterProductLink:
        """
        ربط منتج المورد بمنتج قياسي
        
        المورد يختار منتج من الكتالوج -> يتم ربطه تلقائياً
        """
        master_product = MasterProduct.objects.get(id=master_product_id)
        
        # إنشاء الربط
        link, created = MasterProductLink.objects.get_or_create(
            vendor_product=vendor_product,
            defaults={
                'master_product': master_product,
                'auto_sync': auto_sync
            }
        )
        
        if not created:
            link.master_product = master_product
            link.auto_sync = auto_sync
            link.save()
        
        # مزامنة المواصفات
        if auto_sync:
            link.sync_specifications()
        
        # تحديث العداد
        master_product.linked_products_count = master_product.vendor_links.count()
        master_product.save(update_fields=['linked_products_count'])
        
        return link


class CategoryAttributeService:
    """خدمة السمات الديناميكية"""
    
    @staticmethod
    def get_category_attributes(category_id: str) -> List[Dict[str, Any]]:
        """
        الحصول على السمات الديناميكية للفئة
        
        المورد يختار فئة "أدوات صحية" -> تظهر له حقول:
        - قطر الماسورة (اختيار: 20mm, 25mm, 32mm)
        - المادة (اختيار: PVC, CPVC, PPR)
        - الضغط (اختيار: 10 بار, 16 بار)
        """
        attributes = CategoryAttribute.objects.filter(
            category_id=category_id,
            is_active=True
        ).prefetch_related('templates').order_by('sort_order')
        
        result = []
        for attr in attributes:
            templates = attr.templates.filter(is_active=True).order_by('sort_order')
            
            result.append({
                'id': str(attr.id),
                'name': attr.name,
                'name_en': attr.name_en,
                'type': attr.attribute_type,
                'is_required': attr.is_required,
                'is_filterable': attr.is_filterable,
                'templates': [{
                    'id': str(t.id),
                    'value': t.value,
                    'value_en': t.value_en,
                } for t in templates],
            })
        
        return result
    
    @staticmethod
    def create_product_from_attributes(
        vendor: Any,
        category_id: str,
        name: str,
        price: float,
        attributes_data: Dict[str, Any],
        **product_data
    ) -> Product:
        """
        إنشاء منتج من السمات الديناميكية
        
        المورد يختار:
        - الفئة: "أدوات صحية"
        - قطر الماسورة: "25mm" (من القوالب)
        - المادة: "PPR" (من القوالب)
        - الضغط: "16 بار" (من القوالب)
        
        النظام ينشئ المنتج تلقائياً مع المواصفات
        """
        category = Category.objects.get(id=category_id)
        
        # إنشاء المنتج
        product = Product.objects.create(
            vendor=vendor,
            category=category,
            name=name,
            price=price,
            **product_data
        )
        
        # إضافة المواصفات من السمات
        for attr_id, value in attributes_data.items():
            try:
                attribute = CategoryAttribute.objects.get(id=attr_id)
                
                # التحقق من أن القيمة من القوالب (إن كانت من نوع select)
                if attribute.attribute_type == 'select':
                    template = AttributeTemplate.objects.filter(
                        attribute=attribute,
                        value=value,
                        is_active=True
                    ).first()
                    
                    if not template:
                        # القيمة غير موجودة في القوالب - تخطي
                        continue
                
                # إنشاء المواصفة
                ProductSpecification.objects.create(
                    product=product,
                    name=attribute.name,
                    value=str(value),
                    sort_order=attribute.sort_order
                )
            except CategoryAttribute.DoesNotExist:
                continue
        
        return product



