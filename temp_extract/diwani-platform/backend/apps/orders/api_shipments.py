"""
API الشحنات (Shipments) - نظام القوافل
=======================================

يدعم تقسيم الطلب الواحد إلى عدة شحنات
"""

from typing import List, Optional
from uuid import UUID

from django.http import HttpRequest
from django.shortcuts import get_object_or_404
from django.utils import timezone
from ninja import Router, Schema
from ninja.pagination import paginate, LimitOffsetPagination

from .models import Order, OrderItem
from .models_shipments import Shipment, ShipmentStatus, ShipmentItem
from apps.users.auth import VendorJWTAuth
from apps.stores.models import Store


router = Router(tags=['الشحنات'])


# =============================================
# Schemas
# =============================================

class ShipmentItemCreateSchema(Schema):
    """إنشاء عنصر شحنة"""
    order_item_id: UUID
    quantity: int


class ShipmentCreateSchema(Schema):
    """إنشاء شحنة جديدة"""
    order_id: UUID
    driver_id: Optional[UUID] = None
    external_driver_name: Optional[str] = None
    external_driver_phone: Optional[str] = None
    external_driver_vehicle: Optional[str] = None
    items: List[ShipmentItemCreateSchema]
    notes: Optional[str] = None


class ShipmentSchema(Schema):
    """مخطط الشحنة"""
    id: UUID
    shipment_number: str
    order_id: UUID
    order_number: str
    driver_id: Optional[UUID] = None
    driver_name: Optional[str] = None
    driver_phone: Optional[str] = None
    driver_vehicle: Optional[str] = None
    external_driver_name: Optional[str] = None
    external_driver_phone: Optional[str] = None
    external_driver_vehicle: Optional[str] = None
    status: str
    status_display: str
    items: List[dict]
    total_quantity: int
    tracking_number: str
    current_location: Optional[dict] = None
    assigned_at: Optional[str] = None
    picked_up_at: Optional[str] = None
    in_transit_at: Optional[str] = None
    arrived_at: Optional[str] = None
    delivered_at: Optional[str] = None
    notes: str
    created_at: str
    
    @staticmethod
    def resolve_status_display(obj):
        return obj.get_status_display()
    
    @staticmethod
    def resolve_order_number(obj):
        return obj.order.order_number
    
    @staticmethod
    def resolve_driver_name(obj):
        return obj.get_driver_name()
    
    @staticmethod
    def resolve_driver_phone(obj):
        return obj.get_driver_phone()
    
    @staticmethod
    def resolve_driver_vehicle(obj):
        return obj.get_driver_vehicle()
    
    @staticmethod
    def resolve_total_quantity(obj):
        return obj.get_total_quantity()
    
    @staticmethod
    def resolve_current_location(obj):
        if obj.current_location:
            return {
                'latitude': obj.current_location.y,
                'longitude': obj.current_location.x
            }
        return None


class MessageSchema(Schema):
    """رسالة بسيطة"""
    message: str
    success: bool = True


# =============================================
# API Endpoints
# =============================================

@router.post('/vendor/orders/{order_id}/shipments', response={201: ShipmentSchema, 400: dict}, auth=VendorJWTAuth(), tags=['الشحنات'])
def create_shipment(request: HttpRequest, order_id: UUID, data: ShipmentCreateSchema):
    """
    إنشاء شحنة جديدة للطلب
    
    يسمح للمورد بتقسيم الطلب إلى عدة شحنات
    """
    from apps.stores.models import Store
    
    # التحقق من أن المورد يملك الطلب
    store = Store.objects.filter(owner=request.auth).first()
    if not store:
        return 400, {'error': 'المتجر غير موجود'}
    
    order = get_object_or_404(Order, id=order_id, vendor=store)
    
    # التحقق من صحة العناصر والكميات
    order_items_dict = {item.id: item for item in order.items.all()}
    total_quantity_by_item = {}
    
    for shipment_item in data.items:
        if shipment_item.order_item_id not in order_items_dict:
            return 400, {'error': f'عنصر الطلب {shipment_item.order_item_id} غير موجود'}
        
        order_item = order_items_dict[shipment_item.order_item_id]
        
        # حساب الكمية المرسلة سابقاً
        shipped_quantity = sum(
            si.quantity for si in ShipmentItem.objects.filter(
                order_item=order_item,
                shipment__status__in=[ShipmentStatus.PENDING, ShipmentStatus.ASSIGNED, 
                                     ShipmentStatus.PICKED_UP, ShipmentStatus.IN_TRANSIT, 
                                     ShipmentStatus.ARRIVED, ShipmentStatus.DELIVERED]
            )
        )
        
        available_quantity = order_item.quantity - shipped_quantity
        
        if shipment_item.quantity > available_quantity:
            return 400, {
                'error': f'الكمية المتاحة للعنصر {order_item.product_name} هي {available_quantity} فقط'
            }
        
        total_quantity_by_item[shipment_item.order_item_id] = total_quantity_by_item.get(
            shipment_item.order_item_id, 0
        ) + shipment_item.quantity
    
    # التحقق من السائق
    driver = None
    if data.driver_id:
        driver = get_object_or_404(
            User, 
            id=data.driver_id,
            user_type=UserType.DRIVER
        )
    
    # إنشاء الشحنة
    shipment = Shipment.objects.create(
        order=order,
        driver=driver,
        external_driver_name=data.external_driver_name,
        external_driver_phone=data.external_driver_phone,
        external_driver_vehicle=data.external_driver_vehicle,
        status=ShipmentStatus.PENDING,
        notes=data.notes or '',
        items=[]  # سنملأها بعد إنشاء ShipmentItems
    )
    
    # إنشاء عناصر الشحنة
    shipment_items_data = []
    for shipment_item in data.items:
        order_item = order_items_dict[shipment_item.order_item_id]
        ShipmentItem.objects.create(
            shipment=shipment,
            order_item=order_item,
            quantity=shipment_item.quantity
        )
        shipment_items_data.append({
            'order_item_id': str(order_item.id),
            'product_name': order_item.product_name,
            'quantity': shipment_item.quantity,
            'unit_price': str(order_item.unit_price)
        })
    
    # تحديث items في الشحنة
    shipment.items = shipment_items_data
    shipment.save()
    
    # تحديث حالة الشحنة إذا تم تعيين سائق
    if driver or data.external_driver_name:
        shipment.status = ShipmentStatus.ASSIGNED
        shipment.assigned_at = timezone.now()
        shipment.save()
    
    # إرسال إشعار للعميل
    try:
        from apps.notifications.services import notification_service
        notification_service.send_push_notification(
            user=order.customer,
            title='شحنة جديدة',
            message=f'تم إرسال شحنة جديدة من طلبك #{order.order_number}',
            data={
                'type': 'shipment_created',
                'order_id': str(order.id),
                'shipment_id': str(shipment.id),
                'tracking_number': shipment.tracking_number
            }
        )
    except Exception as e:
        print(f"Error sending notification: {e}")
    
    return 201, shipment


@router.get('/vendor/orders/{order_id}/shipments', response=List[ShipmentSchema], auth=VendorJWTAuth(), tags=['الشحنات'])
def list_order_shipments(request: HttpRequest, order_id: UUID):
    """قائمة شحنات الطلب"""
    from apps.stores.models import Store
    
    store = Store.objects.filter(owner=request.auth).first()
    if not store:
        return []
    
    order = get_object_or_404(Order, id=order_id, vendor=store)
    shipments = Shipment.objects.filter(order=order).order_by('-created_at')
    
    return list(shipments)


@router.get('/shipments/{shipment_id}', response=ShipmentSchema, auth=VendorJWTAuth(), tags=['الشحنات'])
def get_shipment(request: HttpRequest, shipment_id: UUID):
    """تفاصيل شحنة"""
    shipment = get_object_or_404(Shipment, id=shipment_id)
    
    # التحقق من الصلاحيات
    if shipment.order.vendor.owner != request.auth:
        return 403, {'error': 'غير مصرح'}
    
    return shipment


@router.post('/shipments/{shipment_id}/assign-driver', response={200: MessageSchema, 400: dict}, auth=VendorJWTAuth(), tags=['الشحنات'])
def assign_driver_to_shipment(request: HttpRequest, shipment_id: UUID, driver_id: Optional[UUID] = None, 
                              external_driver_name: Optional[str] = None,
                              external_driver_phone: Optional[str] = None,
                              external_driver_vehicle: Optional[str] = None):
    """تعيين سائق للشحنة"""
    shipment = get_object_or_404(Shipment, id=shipment_id)
    
    # التحقق من الصلاحيات
    if shipment.order.vendor.owner != request.auth:
        return 403, {'error': 'غير مصرح'}
    
    if driver_id:
        driver = get_object_or_404(
            User,
            id=driver_id,
            user_type=UserType.DRIVER
        )
        shipment.driver = driver
        shipment.external_driver_name = ''
        shipment.external_driver_phone = ''
        shipment.external_driver_vehicle = ''
    else:
        shipment.driver = None
        shipment.external_driver_name = external_driver_name
        shipment.external_driver_phone = external_driver_phone
        shipment.external_driver_vehicle = external_driver_vehicle
    
    shipment.status = ShipmentStatus.ASSIGNED
    shipment.assigned_at = timezone.now()
    shipment.save()
    
    return 200, {'message': 'تم تعيين السائق بنجاح', 'success': True}

