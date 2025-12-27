"""
API الكتالوج الموحد والقوالب الديناميكية
========================================
"""

from typing import List, Optional, Dict, Any
from uuid import UUID

from ninja import Router, Query, File, UploadedFile
from ninja.pagination import paginate, LimitOffsetPagination
from ninja.security import HttpBearer
from pydantic import BaseModel, Field

from .models import Product, Category
from .models_master_catalog import (
    MasterProduct,
    CategoryAttribute,
    AttributeTemplate,
    MasterProductLink
)
from .services_master_catalog import (
    MasterCatalogService,
    CategoryAttributeService
)

router = Router(tags=['الكتالوج الموحد'])

# =============================================
# Schemas
# =============================================

class MasterProductSchema(BaseModel):
    """منتج قياسي"""
    id: str
    name: str
    name_en: Optional[str] = None
    category: str
    brand: Optional[str] = None
    manufacturer: Optional[str] = None
    image: Optional[str] = None
    short_description: Optional[str] = None
    specifications_count: int


class CategoryAttributeSchema(BaseModel):
    """سمة الفئة"""
    id: str
    name: str
    name_en: Optional[str] = None
    type: str
    is_required: bool
    is_filterable: bool
    templates: List[Dict[str, Any]]


class LinkMasterProductRequest(BaseModel):
    """طلب ربط منتج بمنتج قياسي"""
    master_product_id: str
    auto_sync: bool = True


class CreateProductFromAttributesRequest(BaseModel):
    """طلب إنشاء منتج من السمات"""
    category_id: str
    name: str
    price: float
    attributes: Dict[str, Any] = Field(default_factory=dict)
    stock_quantity: Optional[float] = None
    description: Optional[str] = None


# =============================================
# Endpoints
# =============================================

@router.get('/master-products/search', response=List[MasterProductSchema])
def search_master_products(
    request,
    query: str = Query('', description='كلمة البحث'),
    category_id: Optional[str] = Query(None, description='معرف الفئة'),
    limit: int = Query(20, ge=1, le=100)
):
    """
    البحث في الكتالوج الموحد
    
    المورد يكتب "بلك" -> يظهر له قائمة بجميع أنواع البلوك القياسية
    """
    service = MasterCatalogService()
    results = service.search_master_products(
        query=query,
        category_id=category_id,
        limit=limit
    )
    return results


@router.get('/master-products/{master_product_id}', response=Dict[str, Any])
def get_master_product(request, master_product_id: UUID):
    """الحصول على تفاصيل منتج قياسي"""
    master_product = MasterProduct.objects.select_related('category').prefetch_related(
        'specifications__attribute',
        'specifications__attribute__templates'
    ).get(id=master_product_id)
    
    return {
        'id': str(master_product.id),
        'name': master_product.name,
        'name_en': master_product.name_en,
        'category': {
            'id': str(master_product.category.id),
            'name': master_product.category.name,
        },
        'brand': master_product.brand,
        'manufacturer': master_product.manufacturer,
        'image': master_product.image.url if master_product.image else None,
        'short_description': master_product.short_description,
        'description': master_product.description,
        'specifications': [{
            'attribute': {
                'id': str(spec.attribute.id),
                'name': spec.attribute.name,
                'type': spec.attribute.attribute_type,
            },
            'value': spec.value,
            'unit': spec.unit,
        } for spec in master_product.specifications.all()],
    }


@router.get('/categories/{category_id}/attributes', response=List[CategoryAttributeSchema])
def get_category_attributes(request, category_id: UUID):
    """
    الحصول على السمات الديناميكية للفئة
    
    المورد يختار فئة "أدوات صحية" -> تظهر له حقول:
    - قطر الماسورة (اختيار: 20mm, 25mm, 32mm)
    - المادة (اختيار: PVC, CPVC, PPR)
    """
    service = CategoryAttributeService()
    attributes = service.get_category_attributes(str(category_id))
    return attributes


@router.post('/vendor/products/{product_id}/link-master', response=Dict[str, Any])
def link_product_to_master(
    request,
    product_id: UUID,
    data: LinkMasterProductRequest
):
    """
    ربط منتج المورد بمنتج قياسي
    
    المورد يختار منتج من الكتالوج -> يتم ربطه تلقائياً
    """
    product = Product.objects.get(
        id=product_id,
        vendor__owner=request.user
    )
    
    service = MasterCatalogService()
    link = service.link_vendor_product_to_master(
        vendor_product=product,
        master_product_id=data.master_product_id,
        auto_sync=data.auto_sync
    )
    
    return {
        'success': True,
        'message': 'تم ربط المنتج بالمنتج القياسي بنجاح',
        'link_id': str(link.id),
    }


@router.post('/vendor/products/create-from-attributes', response=Dict[str, Any])
def create_product_from_attributes(
    request,
    data: CreateProductFromAttributesRequest
):
    """
    إنشاء منتج من السمات الديناميكية
    
    المورد يختار:
    - الفئة: "أدوات صحية"
    - قطر الماسورة: "25mm" (من القوالب)
    - المادة: "PPR" (من القوالب)
    
    النظام ينشئ المنتج تلقائياً مع المواصفات
    """
    from apps.stores.models import Store
    
    # الحصول على متجر المورد
    store = Store.objects.get(owner=request.user)
    
    service = CategoryAttributeService()
    product = service.create_product_from_attributes(
        vendor=store,
        category_id=data.category_id,
        name=data.name,
        price=data.price,
        attributes_data=data.attributes,
        stock_quantity=data.stock_quantity or 0,
        description=data.description or '',
    )
    
    return {
        'success': True,
        'message': 'تم إنشاء المنتج بنجاح',
        'product_id': str(product.id),
        'product': {
            'id': str(product.id),
            'name': product.name,
            'price': float(product.price),
        }
    }



