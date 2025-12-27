"""
API الطلبات
===========

Django Ninja API للطلبات والسلة
"""

from typing import List, Optional
from uuid import UUID
from decimal import Decimal

from django.http import HttpRequest
from django.shortcuts import get_object_or_404
from django.db import transaction
from django.utils import timezone
from ninja import Router, Schema
from ninja.pagination import paginate, LimitOffsetPagination

from .models import (
    Order, OrderItem, Cart, CartItem, OrderStatus, PaymentStatus,
    OrderRefund, RefundDistribution, RefundApproval
)
from .schemas import (
    OrderSchema, OrderListSchema, OrderDetailSchema,
    OrderCreateSchema, OrderUpdateSchema,
    OrderStatusUpdateSchema, OrderCancelSchema,
    OrderReviewSchema, OrderReviewCreateSchema,
    CartSchema, CartItemSchema, AddToCartSchema,
    CheckoutSchema,
    MessageSchema, OrderCreatedSchema,
    RefundSchema, RefundRequestSchema, RefundDetailSchema,
    RefundApproveSchema, RefundRejectSchema
)
from .services import OrderService, split_refund_service
from apps.users.auth import JWTAuth, VendorJWTAuth, AdminJWTAuth
from apps.users.models import User


router = Router(tags=['الطلبات'])

order_service = OrderService()


# =============================================
# Helper Functions
# =============================================

def get_client_ip(request: HttpRequest) -> str:
    """الحصول على IP العميل"""
    x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
    if x_forwarded_for:
        ip = x_forwarded_for.split(',')[0]
    else:
        ip = request.META.get('REMOTE_ADDR', '')
    return ip


# =============================================
# API العميل - Customer Orders
# =============================================

@router.post('/orders', response={200: OrderCreatedSchema, 400: dict}, auth=JWTAuth(), tags=['طلبات العميل'])
def create_order(request: HttpRequest, data: OrderCreateSchema):
    """
    إنشاء طلب جديد

    يُنشئ طلب كمسودة قابل للتعديل قبل التأكيد
    """
    result = order_service.create_order(
        customer=request.auth,
        vendor_id=str(data.vendor_id),
        items=[item.dict() for item in data.items],
        delivery_address_id=str(data.delivery_address_id) if data.delivery_address_id else None,
        delivery_type=data.delivery_type,
        delivery_notes=data.delivery_notes or '',
        scheduled_delivery_date=data.scheduled_delivery_date,
        scheduled_delivery_time=data.scheduled_delivery_time or '',
        payment_method=data.payment_method,
        coupon_code=data.coupon_code or '',
        customer_notes=data.customer_notes or '',
        service_date=data.service_date,
        service_time=data.service_time,
        rental_start_date=data.rental_start_date,
        rental_end_date=data.rental_end_date,
        ip_address=get_client_ip(request),
        source='app',
    )

    if result.success:
        return 200, {
            'order_id': result.order.id,
            'order_number': result.order.order_number,
            'payment_url': result.payment_url,
            'message': 'تم إنشاء الطلب بنجاح'
        }

    return 400, {'error': result.error, 'code': result.error_code}


@router.get('/orders', response=List[OrderListSchema], auth=JWTAuth(), tags=['طلبات العميل'])
@paginate(LimitOffsetPagination)
def list_orders(request: HttpRequest):
    """قائمة طلبات العميل"""
    orders = Order.objects.filter(
        customer=request.auth
    ).select_related('vendor', 'delivery_address').order_by('-created_at')
    
    return list(orders)


@router.get('/orders/{order_id}', response=OrderDetailSchema, auth=JWTAuth(), tags=['طلبات العميل'])
def get_order(request: HttpRequest, order_id: UUID):
    """تفاصيل الطلب"""
    order = get_object_or_404(
        Order,
        id=order_id,
        customer=request.auth
    )

    return order


@router.post('/orders/{order_id}/place', response={200: OrderCreatedSchema, 400: dict}, auth=JWTAuth(), tags=['طلبات العميل'])
def place_order(request: HttpRequest, order_id: UUID):
    """
    تأكيد الطلب وبدء الدفع

    ينقل الطلب من مسودة إلى بانتظار الدفع
    """
    order = get_object_or_404(Order, id=order_id, customer=request.auth)

    result = order_service.place_order(order, request.auth)

    if result.success:
        return 200, {
            'order_id': result.order.id,
            'order_number': result.order.order_number,
            'payment_url': result.payment_url,
            'message': 'تم تأكيد الطلب. يرجى إكمال الدفع'
        }

    return 400, {'error': result.error, 'code': result.error_code}


@router.post('/orders/{order_id}/cancel', response={200: MessageSchema, 400: dict}, auth=JWTAuth(), tags=['طلبات العميل'])
def cancel_order(request: HttpRequest, order_id: UUID, data: OrderCancelSchema):
    """إلغاء الطلب"""
    order = get_object_or_404(Order, id=order_id, customer=request.auth)

    result = order_service.cancel_order(
        order=order,
        user=request.auth,
        reason=data.reason,
        notes=data.notes or ''
    )

    if result.success:
        return 200, {'message': 'تم إلغاء الطلب بنجاح', 'success': True}

    return 400, {'error': result.error, 'code': result.error_code}


# =============================================
# API المورد - Vendor Orders
# =============================================

@router.get('/vendor/orders', response=List[OrderListSchema], auth=VendorJWTAuth(), tags=['طلبات المورد'])
@paginate(LimitOffsetPagination)
def list_vendor_orders(request: HttpRequest):
    """قائمة طلبات المورد"""
    from apps.stores.models import Store
    
    store = Store.objects.filter(owner=request.auth).first()
    if not store:
        return []
    
    orders = Order.objects.filter(
        vendor=store
    ).select_related('customer', 'delivery_address').order_by('-created_at')
    
    return list(orders)


@router.get('/vendor/orders/{order_id}', response=OrderDetailSchema, auth=VendorJWTAuth(), tags=['طلبات المورد'])
def get_vendor_order(request: HttpRequest, order_id: UUID):
    """تفاصيل طلب للمورد"""
    from apps.stores.models import Store
    
    store = Store.objects.filter(owner=request.auth).first()
    if not store:
        return 404, {'error': 'المتجر غير موجود'}
    
    order = get_object_or_404(Order, id=order_id, vendor=store)
    return order


@router.post('/vendor/orders/{order_id}/status', response={200: MessageSchema, 400: dict}, auth=VendorJWTAuth(), tags=['طلبات المورد'])
def update_order_status(request: HttpRequest, order_id: UUID, data: OrderStatusUpdateSchema):
    """تحديث حالة الطلب"""
    from apps.stores.models import Store
    
    store = Store.objects.filter(owner=request.auth).first()
    if not store:
        return 400, {'error': 'المتجر غير موجود'}
    
    order = get_object_or_404(Order, id=order_id, vendor=store)
    
    result = order_service.update_status(
        order=order,
        new_status=data.status,
        user=request.auth,
        notes=data.notes or ''
    )
    
    if result.success:
        return 200, {'message': 'تم تحديث حالة الطلب بنجاح', 'success': True}
    
    return 400, {'error': result.error, 'code': result.error_code}


# =============================================
# سلة التسوق
# =============================================

@router.get('/cart', auth=JWTAuth(), tags=['السلة'])
def get_cart(request):
    """الحصول على سلة التسوق"""
    cart, created = Cart.objects.get_or_create(user=request.auth)

    items = []
    for item in cart.items.select_related('product', 'product__vendor').all():
        items.append({
            'cart_item': {
                'id': str(item.id),
                'quantity': item.quantity,
                'created_at': item.created_at.isoformat(),
            },
            'product': {
                'id': str(item.product.id),
                'name': item.product.name,
                'name_en': item.product.name_en,
                'price': float(item.product.price),
                'unit': item.product.unit,
                'images': list(item.product.images.values_list('image', flat=True)[:1]),
                'available_quantity': float(item.product.stock_quantity) if item.product.stock_quantity else 0,
                'minimum_order': float(item.product.min_quantity) if item.product.min_quantity else 1,
                'vendor_id': str(item.product.vendor_id) if item.product.vendor_id else None,
                'supplier_id': str(item.product.vendor_id) if item.product.vendor_id else None,  # للتوافق
            },
            'unit_price': float(item.unit_price),
            'total_price': float(item.total_price),
        })

    return {
        'items': items,
        'total_items': cart.total_items,
        'total_price': float(cart.total_price),
    }


@router.post('/cart/add', auth=JWTAuth(), tags=['السلة'])
def add_to_cart(request, product_id: UUID, quantity: int = 1):
    """إضافة منتج للسلة"""
    from apps.products.models import Product

    # التحقق من وجود المنتج
    product = get_object_or_404(Product, id=product_id)

    # التحقق من التوفر
    if quantity > product.stock_quantity:
        return {'error': 'الكمية المطلوبة غير متوفرة', 'success': False}

    if quantity < product.min_quantity:
        return {'error': f'الحد الأدنى للطلب هو {product.min_quantity}', 'success': False}

    # الحصول على السلة أو إنشاؤها
    cart, _ = Cart.objects.get_or_create(user=request.auth)

    # إضافة المنتج أو تحديث الكمية
    cart_item, created = CartItem.objects.get_or_create(
        cart=cart,
        product=product,
        defaults={'quantity': quantity}
    )

    if not created:
        cart_item.quantity += quantity
        cart_item.save()

    return {
        'message': 'تم إضافة المنتج للسلة',
        'success': True,
        'cart_item_id': str(cart_item.id),
        'quantity': cart_item.quantity,
    }


@router.put('/cart/{item_id}', auth=JWTAuth(), tags=['السلة'])
def update_cart_item(request, item_id: UUID, quantity: int):
    """تحديث كمية عنصر في السلة"""
    cart_item = get_object_or_404(
        CartItem,
        id=item_id,
        cart__user=request.auth
    )

    if quantity <= 0:
        cart_item.delete()
        return {'message': 'تم حذف المنتج من السلة', 'success': True}

    if quantity > cart_item.product.stock_quantity:
        return {'error': 'الكمية المطلوبة غير متوفرة', 'success': False}

    cart_item.quantity = quantity
    cart_item.save()

    return {
        'message': 'تم تحديث الكمية',
        'success': True,
        'quantity': cart_item.quantity,
        'total_price': float(cart_item.total_price),
    }


@router.delete('/cart/{item_id}', auth=JWTAuth(), tags=['السلة'])
def remove_from_cart(request, item_id: UUID):
    """حذف منتج من السلة"""
    cart_item = get_object_or_404(
        CartItem,
        id=item_id,
        cart__user=request.auth
    )

    cart_item.delete()

    return {'message': 'تم حذف المنتج من السلة', 'success': True}


@router.delete('/cart', auth=JWTAuth(), tags=['السلة'])
def clear_cart(request):
    """تفريغ السلة"""
    cart, _ = Cart.objects.get_or_create(user=request.auth)
    cart.items.all().delete()

    return {'message': 'تم تفريغ السلة', 'success': True}


@router.post('/checkout', response={200: dict, 400: dict}, auth=JWTAuth(), tags=['السلة'])
def checkout_from_cart(request: HttpRequest, data: CheckoutSchema):
    """
    إنشاء طلبات من السلة (Multi-Vendor Checkout)
    
    يقسم السلة حسب الموردين وينشئ طلب لكل مورد
    مع ضمان transaction.atomic() لجميع الطلبات
    """
    cart = get_object_or_404(Cart, user=request.auth)
    cart_items = cart.items.select_related('product', 'product__vendor').all()
    
    if not cart_items.exists():
        return 400, {'error': 'السلة فارغة', 'success': False}
    
    # تجميع العناصر حسب المورد
    orders_by_vendor = {}
    for item in cart_items:
        vendor_id = str(item.product.vendor_id)
        if vendor_id not in orders_by_vendor:
            orders_by_vendor[vendor_id] = {
                'vendor_id': vendor_id,
                'items': [],
                'vendor': item.product.vendor
            }
        
        orders_by_vendor[vendor_id]['items'].append({
            'product_id': str(item.product.id),
            'quantity': item.quantity,
            'variant_id': None,
            'selected_options': {}
        })
    
    # إنشاء ParentOrder أولاً، ثم Child Orders
    created_orders = []
    errors = []
    parent_order = None
    
    try:
        with transaction.atomic():
            # إنشاء ParentOrder (طلب رئيسي)
            from apps.orders.models import Order, OrderStatus
            import uuid
            from decimal import Decimal
            
            # الحصول على عنوان التوصيل إن وجد (العنوان المحفوظ)
            delivery_address_obj = None
            if data.delivery_address_id:
                from apps.users.models import UserAddress
                try:
                    delivery_address_obj = UserAddress.objects.get(
                        id=data.delivery_address_id,
                        user=request.auth
                    )
                except UserAddress.DoesNotExist:
                    pass
            
            # تحديد نوع العنوان
            address_type = data.delivery_address_type or 'text'
            if delivery_address_obj:
                address_type = 'saved'
            elif data.delivery_lat and data.delivery_lng:
                address_type = 'map'
            
            parent_order = Order.objects.create(
                id=uuid.uuid4(),
                customer=request.auth,
                vendor=None,  # ParentOrder لا يحتوي على vendor مباشر
                order_type='mixed',
                status=OrderStatus.DRAFT,
                payment_method=data.payment_method or 'card',
                delivery_type=data.delivery_type or 'standard',
                delivery_address=delivery_address_obj,
                delivery_address_text=data.delivery_address_text or '',
                delivery_lat=Decimal(str(data.delivery_lat)) if data.delivery_lat else None,
                delivery_lng=Decimal(str(data.delivery_lng)) if data.delivery_lng else None,
                delivery_address_type=address_type,
                delivery_notes=data.delivery_notes or '',
                customer_notes=data.customer_notes or '',
                ip_address=get_client_ip(request),
                source='app',
                is_parent=True,
            )
            
            # إنشاء Child Orders (الطلبات الفرعية لكل مورد)
            for vendor_id, order_data in orders_by_vendor.items():
                try:
                    result = order_service.create_order(
                        customer=request.auth,
                        vendor_id=vendor_id,
                        items=order_data['items'],
                        delivery_address_id=str(data.delivery_address_id) if data.delivery_address_id else None,
                        delivery_type=data.delivery_type or 'standard',
                        delivery_notes=data.delivery_notes or '',
                        delivery_address_text=data.delivery_address_text or '',
                        delivery_lat=data.delivery_lat,
                        delivery_lng=data.delivery_lng,
                        delivery_address_type=address_type,
                        payment_method=data.payment_method or 'card',
                        customer_notes=data.customer_notes or '',
                        ip_address=get_client_ip(request),
                        source='app',
                        parent_order=parent_order,  # ربط الطلب الفرعي بالطلب الرئيسي
                    )
                    
                    if result.success:
                        created_orders.append({
                            'order_id': str(result.order.id),
                            'order_number': result.order.order_number,
                            'vendor_id': vendor_id,
                            'vendor_name': order_data['vendor'].name,
                        })
                    else:
                        errors.append({
                            'vendor_id': vendor_id,
                            'error': result.error,
                            'error_code': result.error_code
                        })
                        raise ValueError(f'Failed to create order for vendor {vendor_id}: {result.error}')
                        
                except Exception as e:
                    errors.append({
                        'vendor_id': vendor_id,
                        'error': str(e),
                        'error_code': 'unknown_error'
                    })
                    raise
            
            # تحديث المبالغ الإجمالية للـ ParentOrder
            parent_order.calculate_totals()
            parent_order.save()
            
            # تفريغ السلة بعد نجاح جميع الطلبات
            cart.items.all().delete()
            
    except Exception as e:
        return 400, {
            'error': 'فشل إنشاء الطلبات',
            'details': str(e),
            'success': False,
            'created_orders': created_orders,
            'errors': errors
        }
    
    return 200, {
        'success': True,
        'message': f'تم إنشاء {len(created_orders)} طلب بنجاح',
        'parent_order_id': str(parent_order.id) if parent_order else None,
        'parent_order_number': parent_order.order_number if parent_order else None,
        'orders': created_orders,
        'errors': errors if errors else None
    }


# =============================================
# API الاسترداد - Refund Endpoints
# =============================================

# Customer Endpoints
@router.post('/orders/{order_id}/refund/request', response={200: RefundSchema, 400: dict}, auth=JWTAuth(), tags=['استرداد العميل'])
def request_refund(request: HttpRequest, order_id: UUID, data: RefundRequestSchema):
    """طلب إرجاع"""
    order = get_object_or_404(Order, id=order_id, customer=request.auth)
    
    # تحديد المبلغ (إذا لم يُحدد، يُسترد المبلغ الكامل المدفوع)
    refund_amount = data.amount if data.amount else order.paid_amount
    
    # تحديد العنصر (إذا كان موجود)
    item = None
    if data.item_id:
        item = get_object_or_404(OrderItem, id=data.item_id, order=order)
    
    try:
        refund = split_refund_service.request_refund(
            order=order,
            customer=request.auth,
            refund_amount=refund_amount,
            reason=data.reason,
            reason_details=data.reason_details or '',
            evidence_images=data.evidence_images or [],
            item=item
        )
        
        return 200, {
            'id': refund.id,
            'order_id': str(refund.order.id),
            'item_id': str(refund.item.id) if refund.item else None,
            'amount': str(refund.amount),
            'status': refund.status,
            'reason': refund.reason,
            'reason_details': refund.reason_details,
            'evidence_images': refund.evidence_images,
            'requested_at': refund.requested_at.isoformat(),
        }
    except ValueError as e:
        return 400, {'error': str(e)}
    except Exception as e:
        return 400, {'error': f'حدث خطأ أثناء معالجة الطلب: {str(e)}'}


@router.get('/orders/{order_id}/refund/status', response=RefundDetailSchema, auth=JWTAuth(), tags=['استرداد العميل'])
def get_refund_status(request: HttpRequest, order_id: UUID):
    """الحصول على حالة الاسترداد"""
    order = get_object_or_404(Order, id=order_id, customer=request.auth)
    
    refund = order.refunds.order_by('-requested_at').first()
    
    if not refund:
        return 404, {'error': 'لا يوجد طلب استرداد لهذا الطلب'}
    
    # جلب التوزيعات
    distributions = []
    for dist in refund.distributions.select_related('refund', 'refund__order').all():
        distributions.append({
            'id': dist.id,
            'recipient_type': dist.recipient_type,
            'recipient_id': str(dist.recipient_id) if dist.recipient_id else None,
            'original_amount': str(dist.original_amount),
            'refund_amount': str(dist.refund_amount),
            'status': dist.status,
            'tap_refund_id': dist.tap_refund_id,
            'processed_at': dist.processed_at.isoformat() if dist.processed_at else None,
            'error_message': dist.error_message,
        })
    
    # جلب الموافقات
    approvals = []
    for approval in refund.approvals.select_related('order', 'vendor', 'order__vendor').all():
        approvals.append({
            'id': approval.id,
            'order_id': approval.order.id,
            'order_number': approval.order.order_number,
            'vendor_id': approval.vendor.id,
            'vendor_name': approval.vendor.name,
            'status': approval.status,
            'response_notes': approval.response_notes,
            'rejection_reason': approval.rejection_reason,
            'requested_at': approval.requested_at.isoformat(),
            'responded_at': approval.responded_at.isoformat() if approval.responded_at else None,
            'expires_at': approval.expires_at.isoformat(),
            'is_expired': approval.is_expired,
        })
    
    return {
        'id': refund.id,
        'order_id': str(refund.order.id),
            'order_number': refund.order.order_number or str(refund.order.id),
        'item_id': str(refund.item.id) if refund.item else None,
        'amount': str(refund.amount),
        'status': refund.status,
        'reason': refund.reason,
        'reason_details': refund.reason_details,
        'evidence_images': refund.evidence_images,
        'rejection_reason': refund.rejection_reason,
        'transaction_id': refund.transaction_id,
        'requires_vendor_approval': refund.requires_vendor_approval,
        'auto_approve_after_days': refund.auto_approve_after_days,
        'split_details': refund.split_details,
        'requested_at': refund.requested_at.isoformat(),
        'approved_at': refund.approved_at.isoformat() if refund.approved_at else None,
        'completed_at': refund.completed_at.isoformat() if refund.completed_at else None,
        'distributions': distributions,
        'approvals': approvals,
    }


@router.get('/orders/refunds', response=List[RefundSchema], auth=JWTAuth(), tags=['استرداد العميل'])
@paginate(LimitOffsetPagination)
def list_customer_refunds(request: HttpRequest):
    """قائمة طلبات الاسترداد للعميل"""
    refunds = OrderRefund.objects.filter(
        order__customer=request.auth
    ).select_related('order', 'item').order_by('-requested_at')
    
    return [
        {
            'id': refund.id,
            'order_id': str(refund.order.id),
            'item_id': str(refund.item.id) if refund.item else None,
            'amount': str(refund.amount),
            'status': refund.status,
            'reason': refund.reason,
            'reason_details': refund.reason_details,
            'evidence_images': refund.evidence_images,
            'rejection_reason': refund.rejection_reason,
            'transaction_id': refund.transaction_id,
            'requested_at': refund.requested_at.isoformat(),
            'approved_at': refund.approved_at.isoformat() if refund.approved_at else None,
            'completed_at': refund.completed_at.isoformat() if refund.completed_at else None,
        }
        for refund in refunds
    ]


# Vendor Endpoints
@router.get('/vendor/refunds/pending', response=List[RefundDetailSchema], auth=VendorJWTAuth(), tags=['استرداد المورد'])
@paginate(LimitOffsetPagination)
def list_pending_refunds(request: HttpRequest):
    """قائمة طلبات الاسترداد المعلقة للمورد"""
    from apps.stores.models import Store
    
    vendor = get_object_or_404(Store, owner=request.auth)
    
    # جلب الموافقات المعلقة للمورد
    pending_approvals = RefundApproval.objects.filter(
        vendor=vendor,
        status=RefundApproval.ApprovalStatus.PENDING
    ).select_related('refund', 'order', 'vendor')
    
    refunds = [approval.refund for approval in pending_approvals]
    
    # إزالة التكرارات
    refunds = list(set(refunds))
    
    result = []
    for refund in refunds:
        # جلب التوزيعات
        distributions = []
        for dist in refund.distributions.select_related('refund').all():
            distributions.append({
                'id': dist.id,
                'recipient_type': dist.recipient_type,
                'recipient_id': str(dist.recipient_id) if dist.recipient_id else None,
                'original_amount': str(dist.original_amount),
                'refund_amount': str(dist.refund_amount),
                'status': dist.status,
                'tap_refund_id': dist.tap_refund_id,
                'processed_at': dist.processed_at.isoformat() if dist.processed_at else None,
                'error_message': dist.error_message,
            })
        
        # جلب الموافقات
        approvals = []
        for approval in refund.approvals.filter(vendor=vendor).select_related('order', 'vendor'):
            approvals.append({
                'id': approval.id,
                'order_id': approval.order.id,
                'order_number': approval.order.order_number or str(approval.order.id),
                'vendor_id': approval.vendor.id,
                'vendor_name': approval.vendor.name,
                'status': approval.status,
                'response_notes': approval.response_notes,
                'rejection_reason': approval.rejection_reason,
                'requested_at': approval.requested_at.isoformat(),
                'responded_at': approval.responded_at.isoformat() if approval.responded_at else None,
                'expires_at': approval.expires_at.isoformat(),
                'is_expired': approval.is_expired,
            })
        
        result.append({
            'id': refund.id,
            'order_id': str(refund.order.id),
            'order_number': refund.order.order_number or str(refund.order.id),
            'item_id': str(refund.item.id) if refund.item else None,
            'amount': str(refund.amount),
            'status': refund.status,
            'reason': refund.reason,
            'reason_details': refund.reason_details,
            'evidence_images': refund.evidence_images,
            'rejection_reason': refund.rejection_reason,
            'transaction_id': refund.transaction_id,
            'requires_vendor_approval': refund.requires_vendor_approval,
            'auto_approve_after_days': refund.auto_approve_after_days,
            'split_details': refund.split_details,
            'requested_at': refund.requested_at.isoformat(),
            'approved_at': refund.approved_at.isoformat() if refund.approved_at else None,
            'completed_at': refund.completed_at.isoformat() if refund.completed_at else None,
            'distributions': distributions,
            'approvals': approvals,
        })
    
    return result


@router.post('/vendor/refunds/{refund_id}/approve', response={200: MessageSchema, 400: dict}, auth=VendorJWTAuth(), tags=['استرداد المورد'])
def approve_refund(request: HttpRequest, refund_id: UUID, data: RefundApproveSchema):
    """موافقة المورد على الإرجاع"""
    from apps.stores.models import Store
    
    vendor = get_object_or_404(Store, owner=request.auth)
    refund = get_object_or_404(OrderRefund, id=refund_id)
    
    # البحث عن الموافقة المعلقة للمورد (التحقق من الملكية)
    approval = refund.approvals.filter(
        vendor=vendor,
        status=RefundApproval.ApprovalStatus.PENDING
    ).first()
    
    if not approval:
        return 403, {'error': 'ليس لديك صلاحية للوصول إلى هذا الاسترداد'}
    
    try:
        split_refund_service.approve_refund(
            refund=refund,
            vendor=vendor,
            order=approval.order,
            notes=data.notes or ''
        )
        
        return 200, {'message': 'تمت الموافقة على الإرجاع بنجاح', 'success': True}
    except ValueError as e:
        return 400, {'error': str(e)}
    except Exception as e:
        return 400, {'error': f'حدث خطأ أثناء معالجة الموافقة: {str(e)}'}


@router.post('/vendor/refunds/{refund_id}/reject', response={200: MessageSchema, 400: dict}, auth=VendorJWTAuth(), tags=['استرداد المورد'])
def reject_refund(request: HttpRequest, refund_id: UUID, data: RefundRejectSchema):
    """رفض المورد للإرجاع"""
    from apps.stores.models import Store
    
    vendor = get_object_or_404(Store, owner=request.auth)
    refund = get_object_or_404(OrderRefund, id=refund_id)
    
    # البحث عن الموافقة المعلقة للمورد (التحقق من الملكية)
    approval = refund.approvals.filter(
        vendor=vendor,
        status=RefundApproval.ApprovalStatus.PENDING
    ).first()
    
    if not approval:
        return 403, {'error': 'ليس لديك صلاحية للوصول إلى هذا الاسترداد'}
    
    try:
        split_refund_service.reject_refund(
            refund=refund,
            vendor=vendor,
            order=approval.order,
            reason=data.reason
        )
        
        return 200, {'message': 'تم رفض الإرجاع', 'success': True}
    except ValueError as e:
        return 400, {'error': str(e)}
    except Exception as e:
        return 400, {'error': f'حدث خطأ أثناء معالجة الرفض: {str(e)}'}


# Admin Endpoints
@router.get('/admin/refunds', response=List[RefundDetailSchema], auth=AdminJWTAuth(), tags=['إدارة الاسترداد'])
@paginate(LimitOffsetPagination)
def list_all_refunds(request: HttpRequest, status: Optional[str] = None):
    """قائمة جميع طلبات الاسترداد (للإدارة)"""
    refunds = OrderRefund.objects.all().select_related('order', 'item')
    
    if status:
        refunds = refunds.filter(status=status)
    
    refunds = refunds.order_by('-requested_at')
    
    result = []
    for refund in refunds:
        # جلب التوزيعات
        distributions = []
        for dist in refund.distributions.select_related('refund').all():
            distributions.append({
                'id': dist.id,
                'recipient_type': dist.recipient_type,
                'recipient_id': str(dist.recipient_id) if dist.recipient_id else None,
                'original_amount': str(dist.original_amount),
                'refund_amount': str(dist.refund_amount),
                'status': dist.status,
                'tap_refund_id': dist.tap_refund_id,
                'processed_at': dist.processed_at.isoformat() if dist.processed_at else None,
                'error_message': dist.error_message,
            })
        
        # جلب الموافقات
        approvals = []
        for approval in refund.approvals.select_related('order', 'vendor').all():
            approvals.append({
                'id': approval.id,
                'order_id': approval.order.id,
                'order_number': approval.order.order_number or str(approval.order.id),
                'vendor_id': approval.vendor.id,
                'vendor_name': approval.vendor.name,
                'status': approval.status,
                'response_notes': approval.response_notes,
                'rejection_reason': approval.rejection_reason,
                'requested_at': approval.requested_at.isoformat(),
                'responded_at': approval.responded_at.isoformat() if approval.responded_at else None,
                'expires_at': approval.expires_at.isoformat(),
                'is_expired': approval.is_expired,
            })
        
        result.append({
            'id': refund.id,
            'order_id': str(refund.order.id),
            'order_number': refund.order.order_number or str(refund.order.id),
            'item_id': str(refund.item.id) if refund.item else None,
            'amount': str(refund.amount),
            'status': refund.status,
            'reason': refund.reason,
            'reason_details': refund.reason_details,
            'evidence_images': refund.evidence_images,
            'rejection_reason': refund.rejection_reason,
            'transaction_id': refund.transaction_id,
            'requires_vendor_approval': refund.requires_vendor_approval,
            'auto_approve_after_days': refund.auto_approve_after_days,
            'split_details': refund.split_details,
            'requested_at': refund.requested_at.isoformat(),
            'approved_at': refund.approved_at.isoformat() if refund.approved_at else None,
            'completed_at': refund.completed_at.isoformat() if refund.completed_at else None,
            'distributions': distributions,
            'approvals': approvals,
        })
    
    return result


@router.post('/admin/refunds/{refund_id}/force-approve', response={200: MessageSchema, 400: dict}, auth=AdminJWTAuth(), tags=['إدارة الاسترداد'])
def force_approve_refund(request: HttpRequest, refund_id: UUID):
    """إجبار الموافقة على الإرجاع (للإدارة)"""
    refund = get_object_or_404(OrderRefund, id=refund_id)
    
    if refund.status != OrderRefund.RefundStatus.REQUESTED:
        return 400, {'error': 'يمكن الموافقة فقط على طلبات الاسترداد المعلقة'}
    
    try:
        # تحديث جميع الموافقات المعلقة إلى موافق عليها
        refund.approvals.filter(
            status=RefundApproval.ApprovalStatus.PENDING
        ).update(
            status=RefundApproval.ApprovalStatus.APPROVED,
            responded_at=timezone.now(),
            auto_approved=True
        )
        
        # تحديث حالة الاسترداد إلى APPROVED
        refund.status = OrderRefund.RefundStatus.APPROVED
        refund.approved_at = timezone.now()
        refund.save()
        
        # معالجة الإرجاع
        split_refund_service.process_refund(refund)
        
        return 200, {'message': 'تمت الموافقة الإجبارية على الإرجاع بنجاح', 'success': True}
    except Exception as e:
        return 400, {'error': f'حدث خطأ أثناء معالجة الموافقة الإجبارية: {str(e)}'}
