"""
API المتاجر
===========

Django Ninja API للمتاجر والبائعين
"""

from datetime import datetime
from decimal import Decimal
from typing import List, Optional, Dict, Any
from uuid import UUID

from django.contrib.gis.geos import Point
from django.contrib.gis.measure import D
from django.contrib.gis.db.models.functions import Distance
from django.db.models import Q, Avg, Count
from django.shortcuts import get_object_or_404
from ninja import Router, Query, File, UploadedFile, Form
from ninja.pagination import paginate, LimitOffsetPagination

from .models import (
    Store,
    StoreDocument,
    StoreReview,
    StoreServiceArea,
    StoreType,
    StoreStatus,
    VerificationStatus,
)
from .schemas import (
    StoreSchema,
    StoreDetailSchema,
    StoreCreateSchema,
    StoreUpdateSchema,
    StoreListSchema,
    StoreFilterSchema,
    StoreReviewSchema,
    StoreReviewCreateSchema,
    StoreDocumentSchema,
    StoreStatsSchema,
    NearbyStoreSchema,
    MessageSchema,
)
from apps.products.schemas import ProductListSchema
from apps.users.auth import JWTAuth, VendorJWTAuth

router = Router()


# =============================================
# المتاجر العامة
# =============================================

@router.get('/stores', response=List[StoreListSchema], tags=['المتاجر'])
@paginate(LimitOffsetPagination)
def list_stores(request, filters: StoreFilterSchema = Query(...)):
    """قائمة المتاجر"""
    queryset = Store.objects.filter(status=StoreStatus.ACTIVE)

    # البحث
    if filters.search:
        queryset = queryset.filter(
            Q(name__icontains=filters.search) |
            Q(name_en__icontains=filters.search) |
            Q(description__icontains=filters.search)
        )

    # فلتر النوع
    if filters.store_type:
        queryset = queryset.filter(store_type=filters.store_type)

    # فلتر المدينة
    if filters.city:
        queryset = queryset.filter(city__icontains=filters.city)

    # فلتر التقييم
    if filters.min_rating is not None:
        queryset = queryset.filter(rating__gte=filters.min_rating)

    # فلتر التوصيل المجاني
    if filters.free_delivery:
        queryset = queryset.filter(offers_free_delivery=True)

    # فلتر الموثقين فقط
    if filters.verified_only:
        queryset = queryset.filter(verification_status=VerificationStatus.VERIFIED)

    # فلتر المفتوحين الآن (يحتاج معالجة خاصة)
    # if filters.open_now:
    #     queryset = [s for s in queryset if s.is_open]

    # الترتيب
    order_mapping = {
        'newest': '-created_at',
        'rating': '-rating',
        'popular': '-orders_count',
        'nearest': 'distance',  # يحتاج حساب المسافة
    }
    order_by = order_mapping.get(filters.sort_by, '-rating')
    if order_by != 'distance':
        queryset = queryset.order_by(order_by)

    return queryset


@router.get('/stores/featured', response=List[StoreListSchema], tags=['المتاجر'])
def featured_stores(request, limit: int = 10):
    """المتاجر المميزة"""
    return Store.objects.filter(
        status=StoreStatus.ACTIVE,
        is_featured=True
    ).order_by('-rating')[:limit]


@router.get('/stores/top-rated', response=List[StoreListSchema], tags=['المتاجر'])
def top_rated_stores(request, limit: int = 10):
    """المتاجر الأعلى تقييماً"""
    return Store.objects.filter(
        status=StoreStatus.ACTIVE,
        reviews_count__gte=5  # على الأقل 5 تقييمات
    ).order_by('-rating')[:limit]


@router.get('/stores/nearby', response=List[NearbyStoreSchema], tags=['المتاجر'])
def nearby_stores(
    request,
    latitude: float,
    longitude: float,
    radius_km: int = 20,
    store_type: Optional[str] = None,
    limit: int = 20,
):
    """المتاجر القريبة"""
    user_location = Point(longitude, latitude, srid=4326)

    queryset = Store.objects.filter(
        status=StoreStatus.ACTIVE,
        location__isnull=False,
        location__distance_lte=(user_location, D(km=radius_km))
    ).annotate(
        distance=Distance('location', user_location)
    )

    if store_type:
        queryset = queryset.filter(store_type=store_type)

    stores = queryset.order_by('distance')[:limit]

    return [
        {
            **StoreListSchema.from_orm(store).dict(),
            'distance_km': round(store.distance.km, 2) if store.distance else None
        }
        for store in stores
    ]


@router.get('/stores/{store_id}', response=StoreDetailSchema, tags=['المتاجر'])
def get_store(request, store_id: UUID):
    """تفاصيل متجر"""
    store = get_object_or_404(
        Store.objects.prefetch_related('service_areas'),
        id=store_id,
        status=StoreStatus.ACTIVE
    )
    return store


@router.get('/stores/{store_id}/products', response=List[ProductListSchema], tags=['المتاجر'])
@paginate(LimitOffsetPagination)
def store_products(
    request,
    store_id: UUID,
    category_id: Optional[UUID] = None,
    product_type: Optional[str] = None,
):
    """منتجات متجر"""
    from apps.products.models import Product, ProductStatus

    queryset = Product.objects.filter(
        vendor_id=store_id,
        status=ProductStatus.ACTIVE
    )

    if category_id:
        queryset = queryset.filter(category_id=category_id)

    if product_type:
        queryset = queryset.filter(product_type=product_type)

    return queryset.select_related('category').order_by('-created_at')


@router.get('/stores/by-slug/{slug}', response=StoreDetailSchema, tags=['المتاجر'])
def get_store_by_slug(request, slug: str):
    """تفاصيل متجر بالـ slug"""
    return get_object_or_404(Store, slug=slug, status=StoreStatus.ACTIVE)


# =============================================
# تقييمات المتاجر
# =============================================

@router.get('/stores/{store_id}/reviews', response=List[StoreReviewSchema], tags=['تقييمات المتاجر'])
@paginate(LimitOffsetPagination)
def store_reviews(
    request,
    store_id: UUID,
    rating: Optional[int] = None,
):
    """تقييمات متجر"""
    queryset = StoreReview.objects.filter(
        store_id=store_id,
        is_approved=True
    ).select_related('user')

    if rating:
        queryset = queryset.filter(rating=rating)

    return queryset.order_by('-created_at')


@router.post('/stores/{store_id}/reviews', response=StoreReviewSchema, tags=['تقييمات المتاجر'])
def create_store_review(request, store_id: UUID, data: StoreReviewCreateSchema):
    """إضافة تقييم لمتجر"""
    store = get_object_or_404(Store, id=store_id)

    # التحقق من عدم وجود تقييم سابق بدون طلب
    if StoreReview.objects.filter(
        store=store,
        user=request.user,
        order__isnull=True
    ).exists():
        return {'error': 'لقد قمت بتقييم هذا المتجر مسبقاً'}

    review = StoreReview.objects.create(
        store=store,
        user=request.user,
        rating=data.rating,
        title=data.title,
        comment=data.comment,
        delivery_rating=data.delivery_rating,
        quality_rating=data.quality_rating,
        service_rating=data.service_rating,
    )

    return review


# =============================================
# إدارة المتجر (للتاجر)
# =============================================

@router.get('/vendor/store', response=StoreSchema, auth=VendorJWTAuth(), tags=['متجري'])
def my_store(request):
    """متجري"""
    store = Store.objects.filter(owner=request.user).first()
    if not store:
        return {'error': 'لا يوجد متجر مسجل'}
    return store


@router.post('/vendor/store', response=StoreSchema, auth=VendorJWTAuth(), tags=['متجري'])
def create_store(request, data: StoreCreateSchema):
    """إنشاء متجر جديد"""
    # التحقق من عدم وجود متجر سابق
    if Store.objects.filter(owner=request.user).exists():
        return {'error': 'لديك متجر مسجل مسبقاً'}

    # إنشاء الموقع الجغرافي
    location = None
    if data.latitude and data.longitude:
        location = Point(data.longitude, data.latitude, srid=4326)

    store = Store.objects.create(
        owner=request.user,
        store_type=data.store_type,
        name=data.name,
        name_en=data.name_en,
        short_description=data.short_description,
        description=data.description,
        phone=data.phone,
        whatsapp=data.whatsapp,
        email=data.email,
        address=data.address,
        city=data.city,
        district=data.district,
        location=location,
        cr_number=data.cr_number,
        vat_number=data.vat_number,
        min_order_amount=data.min_order_amount or 0,
        delivery_radius_km=data.delivery_radius_km or 50,
        offers_free_delivery=data.offers_free_delivery,
        free_delivery_threshold=data.free_delivery_threshold,
        status=StoreStatus.PENDING,
    )

    return store


@router.put('/vendor/store', response=StoreSchema, auth=VendorJWTAuth(), tags=['متجري'])
def update_store(request, data: StoreUpdateSchema):
    """تحديث متجري"""
    store = get_object_or_404(Store, owner=request.user)

    # تحديث الموقع إن وجد
    if data.latitude and data.longitude:
        store.location = Point(data.longitude, data.latitude, srid=4326)

    for field, value in data.dict(exclude_unset=True, exclude={'latitude', 'longitude'}).items():
        setattr(store, field, value)

    store.save()
    return store


@router.post('/vendor/store/logo', response=MessageSchema, auth=VendorJWTAuth(), tags=['متجري'])
def upload_logo(request, logo: UploadedFile = File(...)):
    """رفع شعار المتجر"""
    store = get_object_or_404(Store, owner=request.user)
    store.logo = logo
    store.save()
    return {'message': 'تم رفع الشعار بنجاح'}


@router.post('/vendor/store/cover', response=MessageSchema, auth=VendorJWTAuth(), tags=['متجري'])
def upload_cover(request, cover: UploadedFile = File(...)):
    """رفع صورة الغلاف"""
    store = get_object_or_404(Store, owner=request.user)
    store.cover_image = cover
    store.save()
    return {'message': 'تم رفع صورة الغلاف بنجاح'}


@router.get('/vendor/store/stats', response=StoreStatsSchema, auth=VendorJWTAuth(), tags=['متجري'])
def store_stats(request):
    """إحصائيات متجري"""
    store = get_object_or_404(Store, owner=request.user)

    from apps.products.models import Product, ProductStatus
    from apps.orders.models import Order
    from django.db.models import Sum
    from django.utils import timezone
    from datetime import timedelta

    today = timezone.now().date()
    this_month_start = today.replace(day=1)
    last_30_days = today - timedelta(days=30)

    # إحصائيات المنتجات
    products_stats = Product.objects.filter(vendor=store).aggregate(
        total=Count('id'),
        active=Count('id', filter=Q(status=ProductStatus.ACTIVE)),
        out_of_stock=Count('id', filter=Q(status=ProductStatus.OUT_OF_STOCK)),
    )

    # إحصائيات الطلبات
    orders_stats = {
        'total': store.orders_count,
        'this_month': 0,  # Order.objects.filter(vendor=store, created_at__gte=this_month_start).count(),
        'pending': 0,
    }

    # إحصائيات المبيعات
    sales_stats = {
        'total': float(store.total_sales),
        'this_month': 0,
        'last_30_days': 0,
    }

    return {
        'store_id': store.id,
        'rating': float(store.rating),
        'reviews_count': store.reviews_count,
        'products': products_stats,
        'orders': orders_stats,
        'sales': sales_stats,
        'verification_status': store.verification_status,
    }


# =============================================
# المستندات والتوثيق
# =============================================

@router.get('/vendor/store/documents', response=List[StoreDocumentSchema], auth=VendorJWTAuth(), tags=['التوثيق'])
def list_documents(request):
    """قائمة مستندات المتجر"""
    store = get_object_or_404(Store, owner=request.user)
    return store.documents.all()


@router.post('/vendor/store/documents', response=StoreDocumentSchema, auth=VendorJWTAuth(), tags=['التوثيق'])
def upload_document(
    request,
    document_type: str = Form(...),
    name: str = Form(...),
    file: UploadedFile = File(...),
    expires_at: Optional[str] = Form(None),
):
    """رفع مستند للتوثيق"""
    store = get_object_or_404(Store, owner=request.user)

    doc = StoreDocument.objects.create(
        store=store,
        document_type=document_type,
        name=name,
        file=file,
        expires_at=expires_at,
    )

    return doc


@router.post('/vendor/store/request-verification', response=MessageSchema, auth=VendorJWTAuth(), tags=['التوثيق'])
def request_verification(request):
    """طلب التوثيق"""
    store = get_object_or_404(Store, owner=request.user)

    # التحقق من اكتمال المستندات
    required_docs = ['cr', 'vat', 'id', 'bank']
    uploaded_types = store.documents.values_list('document_type', flat=True)

    missing = [d for d in required_docs if d not in uploaded_types]
    if missing:
        return {'error': f'المستندات الناقصة: {", ".join(missing)}'}

    store.verification_status = VerificationStatus.PENDING
    store.save()

    return {'message': 'تم إرسال طلب التوثيق بنجاح'}


# =============================================
# مناطق الخدمة
# =============================================

@router.get('/vendor/store/service-areas', auth=VendorJWTAuth(), tags=['مناطق الخدمة'])
def list_service_areas(request):
    """قائمة مناطق الخدمة"""
    store = get_object_or_404(Store, owner=request.user)
    return store.service_areas.filter(is_active=True)


@router.post('/vendor/store/service-areas', response=MessageSchema, auth=VendorJWTAuth(), tags=['مناطق الخدمة'])
def add_service_area(
    request,
    name: str,
    city: str,
    districts: List[str],
    delivery_fee: float = 0,
    min_order: float = 0,
):
    """إضافة منطقة خدمة"""
    store = get_object_or_404(Store, owner=request.user)

    StoreServiceArea.objects.create(
        store=store,
        name=name,
        city=city,
        districts=districts,
        delivery_fee=Decimal(str(delivery_fee)),
        min_order=Decimal(str(min_order)),
    )

    return {'message': 'تم إضافة منطقة الخدمة بنجاح'}


# =============================================
# Tap Connect - ربط الحساب البنكي
# =============================================

@router.post('/vendor/store/connect-tap', response=MessageSchema, auth=VendorJWTAuth(), tags=['المدفوعات'])
def connect_tap_account(
    request,
    bank_name: str,
    iban: str,
    account_name: str,
):
    """ربط حساب Tap للمدفوعات"""
    store = get_object_or_404(Store, owner=request.user)

    # التحقق من التوثيق
    if store.verification_status != VerificationStatus.VERIFIED:
        return {'error': 'يجب توثيق المتجر أولاً'}

    # إنشاء Connected Account في Tap
    from apps.finance.integrations import tap_client

    try:
        result = tap_client.create_connected_account(
            name=store.name,
            email=store.email or request.user.email,
            phone=store.phone,
            iban=iban,
            bank_name=bank_name,
            business_type='company' if store.cr_number else 'individual',
            cr_number=store.cr_number,
            vat_number=store.vat_number,
            metadata={'store_id': str(store.id)}
        )

        store.tap_account_id = result['tap_account_id']
        store.tap_account_status = 'active'
        store.bank_name = bank_name
        store.bank_iban = iban
        store.bank_account_name = account_name
        store.save()

        return {'message': 'تم ربط الحساب بنجاح'}

    except Exception as e:
        return {'error': f'فشل ربط الحساب: {str(e)}'}


@router.get('/vendor/store/balance', auth=VendorJWTAuth(), tags=['المدفوعات'])
def get_store_balance(request):
    """رصيد المتجر"""
    store = get_object_or_404(Store, owner=request.user)

    from apps.finance.models import VendorBalance

    balance = VendorBalance.objects.filter(vendor=store).first()

    if not balance:
        return {
            'available_balance': 0,
            'pending_balance': 0,
            'total_earned': 0,
            'total_withdrawn': 0,
        }

    return {
        'available_balance': float(balance.available_balance),
        'pending_balance': float(balance.pending_balance),
        'total_earned': float(balance.total_earned),
        'total_withdrawn': float(balance.total_withdrawn),
        'last_synced_at': balance.last_synced_at,
    }


# =============================================
# سابقة الأعمال (Portfolio)
# =============================================

@router.get('/vendor/store/portfolio', auth=VendorJWTAuth(), tags=['سابقة الأعمال'])
def list_portfolio(request):
    """قائمة سوابق الأعمال"""
    from .models import VendorPortfolio
    
    store = get_object_or_404(Store, owner=request.user)
    items = store.portfolio_items.all()
    
    return [{
        'id': str(item.id),
        'project_type': item.project_type,
        'title': item.title,
        'description': item.description,
        'client_name': item.client_name,
        'client_type': item.client_type,
        'location': item.location,
        'city': item.city,
        'start_date': item.start_date,
        'end_date': item.end_date,
        'project_value': float(item.project_value) if item.project_value else None,
        'featured_image': item.featured_image.url if item.featured_image else None,
        'is_featured': item.is_featured,
        'is_public': item.is_public,
        'images_count': item.images.count(),
        'created_at': item.created_at,
    } for item in items]


@router.post('/vendor/store/portfolio', auth=VendorJWTAuth(), tags=['سابقة الأعمال'])
def create_portfolio_item(
    request,
    project_type: str = Form('supply'),
    title: str = Form(...),
    description: str = Form(''),
    client_name: str = Form(''),
    client_type: str = Form('private'),
    location: str = Form(''),
    city: str = Form(''),
    start_date: Optional[str] = Form(None),
    end_date: Optional[str] = Form(None),
    project_value: Optional[float] = Form(None),
    featured_image: Optional[UploadedFile] = File(None),
    is_featured: bool = Form(False),
    is_public: bool = Form(True),
):
    """إضافة سابقة أعمال جديدة"""
    from .models import VendorPortfolio
    from datetime import datetime
    
    store = get_object_or_404(Store, owner=request.user)
    
    # تحويل التواريخ
    parsed_start = None
    parsed_end = None
    if start_date:
        try:
            parsed_start = datetime.strptime(start_date, '%Y-%m-%d').date()
        except:
            pass
    if end_date:
        try:
            parsed_end = datetime.strptime(end_date, '%Y-%m-%d').date()
        except:
            pass
    
    item = VendorPortfolio.objects.create(
        store=store,
        project_type=project_type,
        title=title,
        description=description,
        client_name=client_name,
        client_type=client_type,
        location=location,
        city=city,
        start_date=parsed_start,
        end_date=parsed_end,
        project_value=project_value,
        featured_image=featured_image,
        is_featured=is_featured,
        is_public=is_public,
    )
    
    return {
        'success': True,
        'message': 'تم إضافة سابقة الأعمال بنجاح',
        'id': str(item.id),
    }


@router.post('/vendor/store/portfolio/{item_id}/images', auth=VendorJWTAuth(), tags=['سابقة الأعمال'])
def upload_portfolio_images(
    request,
    item_id: UUID,
    image: UploadedFile = File(...),
    caption: str = Form(''),
):
    """رفع صورة لسابقة أعمال"""
    from .models import VendorPortfolio, PortfolioImage
    
    store = get_object_or_404(Store, owner=request.user)
    item = get_object_or_404(VendorPortfolio, id=item_id, store=store)
    
    img = PortfolioImage.objects.create(
        portfolio=item,
        image=image,
        caption=caption,
    )
    
    return {
        'success': True,
        'message': 'تم رفع الصورة بنجاح',
        'image_id': str(img.id),
        'url': img.image.url,
    }


@router.delete('/vendor/store/portfolio/{item_id}', auth=VendorJWTAuth(), tags=['سابقة الأعمال'])
def delete_portfolio_item(request, item_id: UUID):
    """حذف سابقة أعمال"""
    from .models import VendorPortfolio
    
    store = get_object_or_404(Store, owner=request.user)
    item = get_object_or_404(VendorPortfolio, id=item_id, store=store)
    item.delete()
    
    return {'success': True, 'message': 'تم حذف سابقة الأعمال'}


# =============================================
# الشهادات والاعتمادات (Certificates)
# =============================================

@router.get('/vendor/store/certificates', auth=VendorJWTAuth(), tags=['الشهادات'])
def list_certificates(request):
    """قائمة الشهادات"""
    from .models import VendorCertificate
    
    store = get_object_or_404(Store, owner=request.user)
    certs = store.certificates.all()
    
    return [{
        'id': str(cert.id),
        'certificate_type': cert.certificate_type,
        'name': cert.name,
        'issuer': cert.issuer,
        'description': cert.description,
        'issue_date': cert.issue_date,
        'expiry_date': cert.expiry_date,
        'certificate_number': cert.certificate_number,
        'certificate_image': cert.certificate_image.url if cert.certificate_image else None,
        'certificate_file': cert.certificate_file.url if cert.certificate_file else None,
        'is_verified': cert.is_verified,
        'is_expired': cert.is_expired,
        'is_public': cert.is_public,
        'created_at': cert.created_at,
    } for cert in certs]


@router.post('/vendor/store/certificates', auth=VendorJWTAuth(), tags=['الشهادات'])
def create_certificate(
    request,
    certificate_type: str = Form('other'),
    name: str = Form(...),
    issuer: str = Form(''),
    description: str = Form(''),
    issue_date: Optional[str] = Form(None),
    expiry_date: Optional[str] = Form(None),
    certificate_number: str = Form(''),
    certificate_file: Optional[UploadedFile] = File(None),
    certificate_image: Optional[UploadedFile] = File(None),
    is_public: bool = Form(True),
):
    """إضافة شهادة جديدة"""
    from .models import VendorCertificate
    from datetime import datetime
    
    store = get_object_or_404(Store, owner=request.user)
    
    # تحويل التواريخ
    parsed_issue = None
    parsed_expiry = None
    if issue_date:
        try:
            parsed_issue = datetime.strptime(issue_date, '%Y-%m-%d').date()
        except:
            pass
    if expiry_date:
        try:
            parsed_expiry = datetime.strptime(expiry_date, '%Y-%m-%d').date()
        except:
            pass
    
    cert = VendorCertificate.objects.create(
        store=store,
        certificate_type=certificate_type,
        name=name,
        issuer=issuer,
        description=description,
        issue_date=parsed_issue,
        expiry_date=parsed_expiry,
        certificate_number=certificate_number,
        certificate_file=certificate_file,
        certificate_image=certificate_image,
        is_public=is_public,
    )
    
    return {
        'success': True,
        'message': 'تم إضافة الشهادة بنجاح',
        'id': str(cert.id),
    }


@router.delete('/vendor/store/certificates/{cert_id}', auth=VendorJWTAuth(), tags=['الشهادات'])
def delete_certificate(request, cert_id: UUID):
    """حذف شهادة"""
    from .models import VendorCertificate
    
    store = get_object_or_404(Store, owner=request.user)
    cert = get_object_or_404(VendorCertificate, id=cert_id, store=store)
    cert.delete()
    
    return {'success': True, 'message': 'تم حذف الشهادة'}


# =============================================
# ملفات البروفايل (Profile Files)
# =============================================

@router.get('/vendor/store/profile-files', auth=VendorJWTAuth(), tags=['ملفات البروفايل'])
def list_profile_files(request):
    """قائمة ملفات البروفايل"""
    from .models import VendorProfileFile
    
    store = get_object_or_404(Store, owner=request.user)
    files = store.profile_files.all()
    
    return [{
        'id': str(f.id),
        'file_type': f.file_type,
        'name': f.name,
        'description': f.description,
        'file_url': f.file.url if f.file else None,
        'is_public': f.is_public,
        'is_featured': f.is_featured,
        'download_count': f.download_count,
        'created_at': f.created_at,
    } for f in files]


@router.post('/vendor/store/profile-files', auth=VendorJWTAuth(), tags=['ملفات البروفايل'])
def upload_profile_file(
    request,
    file_type: str = Form('profile'),
    name: str = Form(...),
    file: UploadedFile = File(...),
    description: str = Form(''),
    is_public: bool = Form(True),
    is_featured: bool = Form(False),
):
    """رفع ملف بروفايل"""
    from .models import VendorProfileFile
    
    store = get_object_or_404(Store, owner=request.user)
    
    profile_file = VendorProfileFile.objects.create(
        store=store,
        file_type=file_type,
        name=name,
        file=file,
        description=description,
        is_public=is_public,
        is_featured=is_featured,
    )
    
    return {
        'success': True,
        'message': 'تم رفع الملف بنجاح',
        'id': str(profile_file.id),
        'url': profile_file.file.url,
    }


@router.delete('/vendor/store/profile-files/{file_id}', auth=VendorJWTAuth(), tags=['ملفات البروفايل'])
def delete_profile_file(request, file_id: UUID):
    """حذف ملف بروفايل"""
    from .models import VendorProfileFile
    
    store = get_object_or_404(Store, owner=request.user)
    profile_file = get_object_or_404(VendorProfileFile, id=file_id, store=store)
    profile_file.delete()
    
    return {'success': True, 'message': 'تم حذف الملف'}
