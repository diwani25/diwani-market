"""
===================================
منصة ديواني - URL Configuration
===================================
"""

from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static
from ninja_extra import NinjaExtraAPI
from django.http import JsonResponse
import logging
import traceback

logger = logging.getLogger(__name__)

# ===================================
# Custom Exception Handler
# ===================================
def custom_exception_handler(request, exc):
    """
    معالج أخطاء مخصص يسجل الـ Traceback الكامل
    """
    error_type = type(exc).__name__
    error_message = str(exc)
    error_traceback = traceback.format_exc()
    
    # تسجيل الخطأ الكامل في السجلات
    logger.error(f'=== NINJA API EXCEPTION ===')
    logger.error(f'Path: {request.path}')
    logger.error(f'Method: {request.method}')
    logger.error(f'Error Type: {error_type}')
    logger.error(f'Error Message: {error_message}')
    logger.error(f'Full Traceback:\n{error_traceback}')
    logger.error(f'=== END NINJA EXCEPTION ===')
    
    # في وضع التطوير، أظهر التفاصيل الكاملة
    if settings.DEBUG:
        return JsonResponse({
            'error': error_message,
            'error_type': error_type,
            'traceback': error_traceback,
            'path': request.path,
        }, status=500)
    
    # في الإنتاج، رسالة عامة مع نوع الخطأ للتشخيص
    return JsonResponse({
        'error': 'حدث خطأ في الخادم',
        'code': 'internal_server_error',
        'error_type': error_type,
    }, status=500)

# ===================================
# API Configuration
# ===================================
api = NinjaExtraAPI(
    title='Diwani API - منصة ديواني',
    version='2.0.0',
    description='''
    # 🏗️ منصة ديواني لمواد البناء

    منصة سعودية متكاملة للتجارة الإلكترونية في مواد البناء والخدمات اللوجستية

    ## 📦 الميزات الرئيسية:
    - 👤 المصادقة والمستخدمين (OTP، JWT)
    - 🏪 إدارة المتاجر والموردين
    - 📦 المنتجات (مخزون + حسب الطلب)
    - 🛒 سلة التسوق والطلبات
    - 💳 المدفوعات (Tap Connect)
    - 🚚 التوصيل والتتبع اللحظي
    - 💰 النظام المالي والتسوية
    - 🔍 البحث المتقدم (Elasticsearch)
    - 💬 المحادثات (WebSocket)
    - 🔔 الإشعارات الفورية

    ## 🔐 المصادقة:
    استخدم JWT Bearer Token في header:
    ```
    Authorization: Bearer <your_token>
    ```

    ## 💰 التسعير المرن:
    يدعم النظام أنواع تسعير متعددة:
    - سعر ثابت، بالساعة، باليوم
    - بالكيلومتر، بالوزن، بالحجم
    - متدرج (خصومات الكميات)
    - حسب العرض، مجاني

    ## 📍 التغطية الجغرافية:
    جميع المناطق السعودية

    ---
    **الإصدار:** 2.0.0 | **التاريخ:** 2025
    ''',
    urls_namespace='api',
)

# تسجيل exception handler المخصص
api.exception_handler(Exception)(custom_exception_handler)


# ===================================
# Register API Routers
# ===================================

# Users API - المصادقة والمستخدمين
from apps.users.api import router as users_router
api.add_router('/users', users_router, tags=['المستخدمين'])

# Products API - المنتجات والأقسام
from apps.products.api import router as products_router
api.add_router('/products', products_router, tags=['المنتجات'])

# Master Catalog API - الكتالوج الموحد والقوالب الديناميكية
from apps.products.api_master_catalog import router as master_catalog_router
api.add_router('/products', master_catalog_router, tags=['المنتجات'])

# Stores API - المتاجر والبائعين
from apps.stores.api import router as stores_router
api.add_router('/stores', stores_router, tags=['المتاجر'])

# Orders API - الطلبات والتوصيل
from apps.orders.api import router as orders_router
api.add_router('/orders', orders_router, tags=['الطلبات'])

# Shipments API - الشحنات (نظام القوافل)
from apps.orders.api_shipments import router as shipments_router
api.add_router('/orders', shipments_router, tags=['الشحنات'])

# Tenders API - المناقصات (RFQ)
from apps.tenders.api import router as tenders_router
api.add_router('/tenders', tenders_router, tags=['المناقصات'])

# Finance API - النظام المالي
from apps.finance.api import router as finance_router
api.add_router('/finance', finance_router, tags=['المالية'])

# Search API - البحث المتقدم
from apps.search.api import router as search_router
api.add_router('/search', search_router, tags=['البحث'])

# Tracking API - التتبع والتوصيل
from apps.tracking.api import router as tracking_router
api.add_router('/tracking', tracking_router, tags=['التتبع'])

# Disputes API - النزاعات
from apps.disputes.api import router as disputes_router
api.add_router('/disputes', disputes_router, tags=['النزاعات'])

# Chat API - المحادثات
from apps.chat.api import router as chat_router
api.add_router('/chat', chat_router, tags=['المحادثات'])

# ===================================
# URL Patterns
# ===================================
urlpatterns = [
    # Admin Panel - لوحة التحكم
    path('admin/', admin.site.urls),

    # API v1 - واجهة برمجة التطبيقات
    path('api/v1/', api.urls),

    # Finance Webhooks - استقبال أحداث Tap والمحاسبة
    path('webhooks/', include('apps.finance.urls')),

    # Health Check - فحص الحالة
    path('health/', lambda r: __import__('django.http', fromlist=['JsonResponse']).JsonResponse({
        'status': 'healthy',
        'version': '2.0.0',
        'platform': 'Diwani'
    })),
    path('api/health/', lambda r: __import__('django.http', fromlist=['JsonResponse']).JsonResponse({
        'status': 'healthy',
        'version': '2.0.0',
        'platform': 'Diwani'
    })),

    # Prometheus Metrics - مقاييس Prometheus
    path('', include('django_prometheus.urls')),

    # Public Platform Stats - إحصائيات المنصة العامة
    path('api/v1/platform/stats/', lambda r: _get_platform_stats(r)),
]


def _get_platform_stats(request):
    """إحصائيات المنصة العامة (بدون مصادقة)"""
    from django.http import JsonResponse
    from django.core.cache import cache
    from django.db.models import Avg, Count
    from django.utils import timezone
    from datetime import timedelta

    # محاولة جلب من الكاش أولاً (صالح لساعة)
    cache_key = 'platform_stats_v1'
    stats = cache.get(cache_key)

    if not stats:
        try:
            from apps.users.models import User, VendorProfile
            from apps.products.models import Product
            from apps.orders.models import Order

            # حساب الإحصائيات الحقيقية
            total_suppliers = VendorProfile.objects.filter(
                verification_status='verified'
            ).count() or VendorProfile.objects.count() or 0

            total_products = Product.objects.filter(
                status__in=['active', 'published']
            ).count() or 0

            total_orders = Order.objects.filter(
                status__in=['delivered', 'completed']
            ).count() or 0

            total_users = User.objects.filter(
                is_active=True
            ).count() or 0

            # متوسط التقييم - من مراجعات المنتجات
            from apps.products.models import ProductReview
            avg_rating = ProductReview.objects.filter(
                is_approved=True
            ).aggregate(avg=Avg('rating'))['avg'] or 4.8

            stats = {
                'total_suppliers': total_suppliers,
                'total_products': total_products,
                'total_orders': total_orders,
                'total_users': total_users,
                'average_rating': round(float(avg_rating), 1),
                'updated_at': timezone.now().isoformat(),
            }

            # حفظ في الكاش لمدة ساعة
            cache.set(cache_key, stats, timeout=3600)

        except Exception as e:
            # في حالة خطأ، نعيد قيم افتراضية
            stats = {
                'total_suppliers': 0,
                'total_products': 0,
                'total_orders': 0,
                'total_users': 0,
                'average_rating': 0,
                'updated_at': timezone.now().isoformat(),
                'error': str(e) if request.GET.get('debug') else None,
            }

    return JsonResponse(stats)

# ===================================
# Development URLs
# ===================================
if settings.DEBUG:
    # Static & Media files
    urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)

    # Debug Toolbar
    try:
        import debug_toolbar
        urlpatterns += [path('__debug__/', include(debug_toolbar.urls))]
    except ImportError:
        pass

    # Silk Profiler
    try:
        urlpatterns += [path('silk/', include('silk.urls', namespace='silk'))]
    except ImportError:
        pass

# ===================================
# Admin Customization
# ===================================
admin.site.site_header = 'لوحة تحكم ديواني'
admin.site.site_title = 'ديواني'
admin.site.index_title = 'مرحباً بك في لوحة التحكم'
