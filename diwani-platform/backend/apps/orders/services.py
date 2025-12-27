"""
خدمات نظام الطلبات
==================

خدمات إدارة الطلبات والتوصيل
"""

import uuid
from decimal import Decimal
from collections import defaultdict
from typing import Optional, List, Dict, Any, Tuple
from dataclasses import dataclass

from django.conf import settings
from django.db import transaction
from django.db.models import Sum, Count, Avg, Q
from django.utils import timezone

from .models import (
    Order,
    OrderItem,
    OrderStatus,
    PaymentStatus,
    OrderType,
    DeliveryType,
    OrderDelivery,
    OrderStatusHistory,
    OrderReview,
    OrderRefund,
    RefundDistribution,
    RefundApproval,
    CancellationReason,
)
from .exceptions import (
    RefundError,
    InsufficientBalanceError,
    TapRefundFailedError,
    RefundDistributionNotFoundError,
    RefundAlreadyProcessedError,
)


@dataclass
class OrderResult:
    """نتيجة عملية الطلب"""
    success: bool
    order: Optional[Order] = None
    error: Optional[str] = None
    error_code: Optional[str] = None
    payment_url: Optional[str] = None


@dataclass
class OrderTotals:
    """مجاميع الطلب"""
    subtotal: Decimal
    delivery_fee: Decimal
    service_fee: Decimal
    discount: Decimal
    coupon_discount: Decimal
    tax: Decimal
    total: Decimal


# =============================================
# خدمة الطلبات
# =============================================

class OrderService:
    """خدمة إدارة الطلبات الرئيسية"""

    def create_order(
        self,
        customer,
        vendor_id: str,
        items: List[Dict[str, Any]],
        delivery_address_id: Optional[str] = None,
        delivery_type: str = 'standard',
        delivery_notes: str = '',
        delivery_address_text: str = '',  # العنوان النصي المكتوب
        delivery_lat: Optional[float] = None,  # خط العرض (من الخريطة)
        delivery_lng: Optional[float] = None,  # خط الطول (من الخريطة)
        delivery_address_type: str = 'text',  # text, map, saved
        scheduled_delivery_date=None,
        scheduled_delivery_time: str = '',
        payment_method: str = 'card',
        coupon_code: str = '',
        customer_notes: str = '',
        service_date=None,
        service_time=None,
        rental_start_date=None,
        rental_end_date=None,
        ip_address: str = '',
        source: str = 'app',
        parent_order=None,  # للربط بالطلب الرئيسي
    ) -> OrderResult:
        """
        إنشاء طلب جديد

        يتحقق من توفر المنتجات ويحسب الأسعار
        """
        from apps.stores.models import Store
        from apps.products.models import Product, ProductVariant, ProductOptionValue
        from apps.users.models import UserAddress

        # التحقق من المتجر
        try:
            vendor = Store.objects.get(id=vendor_id, status='active')
        except Store.DoesNotExist:
            return OrderResult(
                success=False,
                error='المتجر غير موجود أو غير نشط',
                error_code='vendor_not_found'
            )

        # التحقق من العنوان
        delivery_address = None
        if delivery_address_id and delivery_type != DeliveryType.PICKUP:
            try:
                delivery_address = UserAddress.objects.get(
                    id=delivery_address_id,
                    user=customer
                )
            except UserAddress.DoesNotExist:
                return OrderResult(
                    success=False,
                    error='عنوان التوصيل غير موجود',
                    error_code='address_not_found'
                )

        # تحديد نوع الطلب
        order_type = self._determine_order_type(items)

        with transaction.atomic():
            # تحويل إحداثيات الخريطة
            from decimal import Decimal
            lat_decimal = Decimal(str(delivery_lat)) if delivery_lat else None
            lng_decimal = Decimal(str(delivery_lng)) if delivery_lng else None
            
            # إنشاء الطلب
            order = Order.objects.create(
                customer=customer,
                vendor=vendor,
                order_type=order_type,
                status=OrderStatus.DRAFT,
                payment_method=payment_method,
                delivery_type=delivery_type,
                delivery_address=delivery_address,
                delivery_address_text=delivery_address_text,
                delivery_lat=lat_decimal,
                delivery_lng=lng_decimal,
                delivery_address_type=delivery_address_type,
                delivery_notes=delivery_notes,
                scheduled_delivery_date=scheduled_delivery_date,
                scheduled_delivery_time=scheduled_delivery_time,
                customer_notes=customer_notes,
                coupon_code=coupon_code,
                service_date=service_date,
                service_time=service_time,
                rental_start_date=rental_start_date,
                rental_end_date=rental_end_date,
                ip_address=ip_address,
                source=source,
                parent_order=parent_order,  # ربط بالطلب الرئيسي إن وجد
            )

            # إضافة العناصر
            for item_data in items:
                product_id = item_data.get('product_id')
                variant_id = item_data.get('variant_id')
                quantity = Decimal(str(item_data.get('quantity', 1)))
                selected_options = item_data.get('selected_options', {})
                rental_days = item_data.get('rental_days', 0)
                rental_hours = item_data.get('rental_hours', 0)
                service_details = item_data.get('service_details', {})

                # جلب المنتج
                try:
                    product = Product.objects.get(id=product_id)
                except Product.DoesNotExist:
                    order.delete()
                    return OrderResult(
                        success=False,
                        error=f'المنتج غير موجود: {product_id}',
                        error_code='product_not_found'
                    )

                # التحقق من التوفر
                if not product.is_available:
                    order.delete()
                    return OrderResult(
                        success=False,
                        error=f'المنتج غير متاح: {product.name}',
                        error_code='product_unavailable'
                    )

                # جلب المتغير إن وجد
                variant = None
                if variant_id:
                    try:
                        variant = ProductVariant.objects.get(
                            id=variant_id,
                            product=product
                        )
                    except ProductVariant.DoesNotExist:
                        pass

                # حساب السعر
                unit_price = variant.price if variant else product.price

                # حساب سعر الخيارات
                options_price = Decimal('0')
                if selected_options:
                    for option_id, value_id in selected_options.items():
                        try:
                            option_value = ProductOptionValue.objects.get(
                                id=value_id,
                                option__product=product
                            )
                            options_price += option_value.price_adjustment
                        except ProductOptionValue.DoesNotExist:
                            pass

                # حساب السعر للتأجير
                if rental_days > 0 or rental_hours > 0:
                    unit_price = self._calculate_rental_price(
                        product, rental_days, rental_hours
                    )

                # حساب الإجمالي
                total_price = (unit_price + options_price) * quantity

                # إنشاء عنصر الطلب
                OrderItem.objects.create(
                    order=order,
                    product=product,
                    variant=variant,
                    unit_price=unit_price,
                    quantity=quantity,
                    total_price=total_price,
                    pricing_type=product.pricing_type,
                    selected_options=selected_options,
                    options_price=options_price,
                    rental_days=rental_days,
                    rental_hours=rental_hours,
                    service_details=service_details,
                )

            # حساب رسوم التوصيل
            order.delivery_fee = self._calculate_delivery_fee(
                order, delivery_type, delivery_address
            )

            # تطبيق الكوبون
            if coupon_code:
                coupon_discount = self._apply_coupon(order, coupon_code)
                order.coupon_discount = coupon_discount

            # حساب العمولات
            self._calculate_commissions(order, vendor)

            # حساب المجاميع
            order.calculate_totals()
            order.save()

            # إنشاء سجل التوصيل
            if delivery_type != DeliveryType.PICKUP:
                OrderDelivery.objects.create(
                    order=order,
                    estimated_distance_km=self._estimate_distance(
                        vendor, delivery_address
                    ) if delivery_address else None,
                )

            # تسجيل الحالة
            OrderStatusHistory.objects.create(
                order=order,
                status=OrderStatus.DRAFT,
                changed_by=customer,
                notes='تم إنشاء الطلب'
            )

        return OrderResult(
            success=True,
            order=order
        )

    def place_order(self, order: Order, user) -> OrderResult:
        """
        تأكيد الطلب وبدء عملية الدفع

        ينقل الطلب من مسودة إلى بانتظار الدفع
        """
        if order.status != OrderStatus.DRAFT:
            return OrderResult(
                success=False,
                error='الطلب ليس في حالة المسودة',
                error_code='invalid_status'
            )

        with transaction.atomic():
            # قفل الطلب للتأكد من عدم التعديل المتوازي
            order = Order.objects.select_for_update().get(id=order.id)

            # التحقق من توفر المنتجات مع حجز المخزون
            reserve_result = self._reserve_inventory(order)
            if not reserve_result.success:
                return reserve_result

            # التحقق من التوفر العام (الحالة)
            for item in order.items.select_related('product').all():
                if not item.product.is_available:
                    self._release_inventory(order)  # فك الحجز إذا تعثرنا بعد الحجز
                    return OrderResult(
                        success=False,
                        error=f'المنتج غير متاح: {item.product.name}',
                        error_code='product_unavailable'
                    )

            # تحديث الحالة
            order.update_status(OrderStatus.PENDING_PAYMENT, user, 'بانتظار الدفع')
            order.placed_at = timezone.now()
            order.save(update_fields=['placed_at', 'inventory_reserved'])

            # إنشاء رابط الدفع
            payment_url = self._create_payment_session(order)

        return OrderResult(
            success=True,
            order=order,
            payment_url=payment_url
        )

    def confirm_payment(
        self,
        order: Order,
        transaction_id: str,
        amount: Decimal
    ) -> OrderResult:
        """
        تأكيد الدفع

        يُستدعى من webhook بوابة الدفع
        """
        if order.payment_status == PaymentStatus.PAID:
            return OrderResult(success=True, order=order)

        order.paid_amount = amount
        order.payment_status = PaymentStatus.PAID

        # تحديث حالة الطلب
        if order.status == OrderStatus.PENDING_PAYMENT:
            order.update_status(OrderStatus.CONFIRMED, notes='تم الدفع بنجاح')

        order.save()

        # إنشاء المعاملة المالية
        self._create_transaction(order, transaction_id, amount)

        # إرسال إشعارات
        self._send_order_notifications(order, 'confirmed')

        return OrderResult(success=True, order=order)

    def accept_order(self, order: Order, vendor_user) -> OrderResult:
        """
        قبول الطلب من التاجر
        """
        if order.status not in [OrderStatus.CONFIRMED, OrderStatus.PENDING]:
            return OrderResult(
                success=False,
                error='لا يمكن قبول الطلب في هذه الحالة',
                error_code='invalid_status'
            )

        order.update_status(
            OrderStatus.ACCEPTED,
            vendor_user,
            'تم قبول الطلب من التاجر'
        )

        # إرسال إشعار للعميل
        self._send_order_notifications(order, 'accepted')

        return OrderResult(success=True, order=order)

    def update_status(
        self,
        order: Order,
        new_status: str,
        user,
        notes: str = ''
    ) -> OrderResult:
        """
        تحديث حالة الطلب
        """
        # التحقق من صحة التحويل
        valid_transitions = self._get_valid_transitions(order.status)

        if new_status not in valid_transitions:
            return OrderResult(
                success=False,
                error=f'لا يمكن تحويل الحالة من {order.status} إلى {new_status}',
                error_code='invalid_transition'
            )

        order.update_status(new_status, user, notes)

        # إرسال إشعارات
        self._send_order_notifications(order, new_status)

        return OrderResult(success=True, order=order)

    def cancel_order(
        self,
        order: Order,
        user,
        reason: str,
        notes: str = ''
    ) -> OrderResult:
        """
        إلغاء الطلب
        """
        if not order.can_cancel:
            return OrderResult(
                success=False,
                error='لا يمكن إلغاء هذا الطلب',
                error_code='cannot_cancel'
            )

        with transaction.atomic():
            order = Order.objects.select_for_update().get(id=order.id)

            # فك حجز المخزون إن وجد
            self._release_inventory(order)

            order.cancellation_reason = reason
            order.cancellation_notes = notes
            order.cancelled_by = user
            order.update_status(OrderStatus.CANCELLED, user, notes)

            # معالجة الاسترداد إذا كان مدفوعاً
            if order.is_paid:
                self._process_refund(order, order.paid_amount, user)

        # إرسال إشعارات
        self._send_order_notifications(order, 'cancelled')

        return OrderResult(success=True, order=order)

    def get_order_stats(
        self,
        user,
        user_type: str = 'customer',
        vendor_id: Optional[str] = None,
        start_date=None,
        end_date=None
    ) -> Dict[str, Any]:
        """
        إحصائيات الطلبات
        """
        if user_type == 'customer':
            queryset = Order.objects.filter(customer=user)
        else:  # vendor
            from apps.stores.models import Store
            store = Store.objects.filter(id=vendor_id).first()
            if not store:
                return {}
            queryset = Order.objects.filter(vendor=store)

        if start_date:
            queryset = queryset.filter(created_at__date__gte=start_date)
        if end_date:
            queryset = queryset.filter(created_at__date__lte=end_date)

        stats = queryset.aggregate(
            total_orders=Count('id'),
            total_revenue=Sum('total_amount'),
            avg_order_value=Avg('total_amount'),
        )

        # إحصائيات حسب الحالة
        status_counts = queryset.values('status').annotate(
            count=Count('id')
        )

        status_dict = {s['status']: s['count'] for s in status_counts}

        return {
            'total_orders': stats.get('total_orders') or 0,
            'total_revenue': float(stats.get('total_revenue') or 0),
            'average_order_value': float(stats.get('avg_order_value') or 0),
            'pending_orders': status_dict.get(OrderStatus.PENDING, 0),
            'processing_orders': status_dict.get(OrderStatus.PROCESSING, 0),
            'completed_orders': status_dict.get(OrderStatus.COMPLETED, 0),
            'cancelled_orders': status_dict.get(OrderStatus.CANCELLED, 0),
        }

    # =============================================
    # إدارة المخزون (حجز/إرجاع)
    # =============================================
    def _inventory_requirements(self, order: Order) -> dict:
        """تجميع الكميات المطلوبة لكل منتج مع تتبع المخزون"""
        from apps.products.models import ProductType

        qty_map = defaultdict(Decimal)
        for item in order.items.select_related('product'):
            product = item.product
            if not product:
                continue

            # فقط منتجات المخزون التي تتطلب تتبع ولا تسمح بالطلب المسبق
            if product.product_type != ProductType.STOCK:
                continue
            if not product.track_inventory or product.allow_backorder:
                continue

            qty_map[product.id] += item.quantity

        return qty_map

    def _reserve_inventory(self, order: Order) -> OrderResult:
        """حجز المخزون للطلب مع قفل الصفوف"""
        from apps.products.models import Product

        qty_map = self._inventory_requirements(order)
        if order.inventory_reserved or not qty_map:
            return OrderResult(success=True, order=order)

        products = {
            p.id: p for p in Product.objects.select_for_update().filter(id__in=qty_map.keys())
        }

        # التحقق من التوفر بعد القفل
        for pid, required_qty in qty_map.items():
            product = products.get(pid)
            if not product or product.stock_quantity < required_qty:
                return OrderResult(
                    success=False,
                    error='الكمية غير متوفرة لهذا المنتج',
                    error_code='out_of_stock'
                )

        # Wrap the reservation in an atomic transaction to ensure consistency
        from django.db import transaction
        with transaction.atomic():
            # Deduct stock and mark reservation
            for pid, required_qty in qty_map.items():
                product = products[pid]
                product.stock_quantity -= required_qty
                product.save()
            order.inventory_reserved = True
            order.save(update_fields=['inventory_reserved'])
            return OrderResult(success=True, order=order)

    def _release_inventory(self, order: Order):
        """إرجاع المخزون المحجوز إذا كان محجوزاً"""
        from apps.products.models import Product

        if not order.inventory_reserved:
            return

        qty_map = self._inventory_requirements(order)
        if not qty_map:
            order.inventory_reserved = False
            order.save(update_fields=['inventory_reserved'])
            return

        products = {
            p.id: p for p in Product.objects.select_for_update().filter(id__in=qty_map.keys())
        }

        for pid, qty in qty_map.items():
            product = products.get(pid)
            if not product:
                continue
            product.stock_quantity += qty
            product.save()

        order.inventory_reserved = False
        order.save(update_fields=['inventory_reserved'])

    # =============================================
    # الدوال المساعدة
    # =============================================

    def _determine_order_type(self, items: List[Dict]) -> str:
        """تحديد نوع الطلب بناءً على العناصر"""
        from apps.products.models import Product

        if not items:
            return OrderType.PRODUCT

        # جمع أنواع المنتجات
        types_found = set()

        for item in items:
            product_id = item.get('product_id')
            if product_id:
                try:
                    product = Product.objects.get(id=product_id)
                    product_type = getattr(product, 'product_type', None)

                    if product_type:
                        # تحويل نوع المنتج إلى نوع الطلب
                        type_mapping = {
                            'product': OrderType.PRODUCT,
                            'service': OrderType.SERVICE,
                            'rental': OrderType.RENTAL,
                            'equipment': OrderType.RENTAL,
                            'transport': OrderType.TRANSPORT,
                            'installation': OrderType.INSTALLATION,
                            'maintenance': OrderType.MAINTENANCE,
                            'labor': OrderType.LABOR,
                        }
                        order_type = type_mapping.get(product_type, OrderType.PRODUCT)
                        types_found.add(order_type)
                except Product.DoesNotExist:
                    pass

            # التحقق من نوع العنصر المباشر
            item_type = item.get('item_type') or item.get('type')
            if item_type:
                if item_type == 'rental' or item.get('rental_start'):
                    types_found.add(OrderType.RENTAL)
                elif item_type == 'service':
                    types_found.add(OrderType.SERVICE)
                elif item_type == 'transport':
                    types_found.add(OrderType.TRANSPORT)

        # تحديد النوع النهائي
        if not types_found:
            return OrderType.PRODUCT
        elif len(types_found) == 1:
            return types_found.pop()
        else:
            # أكثر من نوع = مختلط
            return OrderType.MIXED

    def _calculate_delivery_fee(
        self,
        order: Order,
        delivery_type: str,
        address
    ) -> Decimal:
        """حساب رسوم التوصيل"""
        if delivery_type == DeliveryType.PICKUP:
            return Decimal('0')

        # رسوم أساسية
        base_fees = {
            DeliveryType.STANDARD: Decimal('25'),
            DeliveryType.EXPRESS: Decimal('45'),
            DeliveryType.SAME_DAY: Decimal('60'),
            DeliveryType.CRANE: Decimal('200'),
            DeliveryType.TRUCK: Decimal('150'),
        }

        base_fee = base_fees.get(delivery_type, Decimal('25'))

        # إضافة رسوم حسب المسافة
        try:
            distance_km = self._estimate_distance(order.vendor, address)

            # رسوم المسافة: 2 ريال لكل كيلومتر بعد أول 5 كم
            if distance_km > 5:
                extra_distance = distance_km - Decimal('5')
                distance_fee = (extra_distance * Decimal('2')).quantize(Decimal('0.01'))
                base_fee += distance_fee

            # رسوم إضافية للمسافات البعيدة (أكثر من 20 كم)
            if distance_km > 20:
                long_distance_surcharge = Decimal('15')
                base_fee += long_distance_surcharge

            # رسوم إضافية للمسافات البعيدة جداً (أكثر من 50 كم)
            if distance_km > 50:
                very_long_distance_surcharge = Decimal('30')
                base_fee += very_long_distance_surcharge

        except Exception:
            # في حالة فشل حساب المسافة، نستخدم الرسوم الأساسية فقط
            pass

        return base_fee

    def _apply_coupon(self, order: Order, coupon_code: str) -> Decimal:
        """تطبيق كوبون الخصم"""
        from django.core.cache import cache

        if not coupon_code:
            return Decimal('0')

        try:
            # محاولة الحصول على الكوبون من قاعدة البيانات
            from apps.marketing.models import Coupon, CouponUsage

            coupon = Coupon.objects.filter(
                code__iexact=coupon_code.strip(),
                is_active=True
            ).first()

            if not coupon:
                return Decimal('0')

            # التحقق من صلاحية الكوبون
            now = timezone.now()

            # التحقق من تاريخ البدء
            if coupon.start_date and coupon.start_date > now:
                return Decimal('0')

            # التحقق من تاريخ الانتهاء
            if coupon.end_date and coupon.end_date < now:
                return Decimal('0')

            # التحقق من عدد مرات الاستخدام الكلي
            if coupon.max_uses and coupon.usage_count >= coupon.max_uses:
                return Decimal('0')

            # التحقق من عدد مرات استخدام المستخدم
            if coupon.max_uses_per_user:
                user_usage = CouponUsage.objects.filter(
                    coupon=coupon,
                    user=order.customer
                ).count()
                if user_usage >= coupon.max_uses_per_user:
                    return Decimal('0')

            # التحقق من الحد الأدنى للطلب
            if coupon.minimum_order_amount and order.subtotal < coupon.minimum_order_amount:
                return Decimal('0')

            # التحقق من المتجر (إن كان الكوبون خاص بمتجر معين)
            if coupon.vendor_id and coupon.vendor_id != order.vendor_id:
                return Decimal('0')

            # حساب الخصم
            if coupon.discount_type == 'percentage':
                discount = (order.subtotal * coupon.discount_value / 100).quantize(Decimal('0.01'))
                # تطبيق الحد الأقصى للخصم
                if coupon.max_discount_amount and discount > coupon.max_discount_amount:
                    discount = coupon.max_discount_amount
            else:  # fixed amount
                discount = min(coupon.discount_value, order.subtotal)

            # تسجيل استخدام الكوبون
            CouponUsage.objects.create(
                coupon=coupon,
                user=order.customer,
                order=order,
                discount_amount=discount
            )

            # تحديث عداد الاستخدام
            coupon.usage_count += 1
            coupon.save(update_fields=['usage_count'])

            # حفظ الكوبون في الطلب
            order.coupon_code = coupon_code
            order.coupon_discount = discount

            return discount

        except ImportError:
            # إذا لم يوجد تطبيق التسويق، نتجاهل الكوبون
            return Decimal('0')
        except Exception:
            # في حالة أي خطأ، نرجع صفر
            return Decimal('0')

    def _calculate_commissions(self, order: Order, vendor):
        """حساب العمولات"""
        from apps.finance.services import commission_service

        vendor_rate = commission_service.get_vendor_commission_rate(
            vendor_id=str(vendor.id),
            order_amount=order.subtotal
        )

        order.vendor_commission = (order.subtotal * vendor_rate).quantize(Decimal('0.01'))
        order.platform_commission = order.vendor_commission

    def _calculate_rental_price(
        self,
        product,
        days: int,
        hours: int,
        driver_profile=None
    ) -> Decimal:
        """
        حساب سعر التأجير بذكاء بناءً على المنتج أو ملف المشغل
        """
        # إذا كان هناك مشغل محدد، نستخدم تسعيره الخاص (للمعدات المستقلة)
        if driver_profile and driver_profile.category == 'equipment':
            d_rate = driver_profile.daily_rate or product.price
            h_rate = driver_profile.hourly_rate or (d_rate / 8)
        else:
            # استخدام إعدادات المنتج
            pricing_config = getattr(product, 'pricing_config', {})
            d_rate = pricing_config.get('daily_rate', product.price)
            h_rate = pricing_config.get('hourly_rate', Decimal(str(d_rate)) / 8)

        d_rate = Decimal(str(d_rate))
        h_rate = Decimal(str(h_rate))

        # منطق الخصم الزمني
        total = (d_rate * days) + (h_rate * hours)
        
        # خصم أسبوعي (أكثر من 6 أيام)
        if days >= 7 and days < 30:
            total *= Decimal('0.90')  # خصم 10%
        # خصم شهري (أكثر من 29 يوم)
        elif days >= 30:
            total *= Decimal('0.80')  # خصم 20%

        return total.quantize(Decimal('0.01'))

    def _estimate_distance(self, vendor, address) -> Decimal:
        """تقدير المسافة"""
        if not vendor.location or not address.location:
            return Decimal('10')

        # حساب المسافة الفعلية
        distance = vendor.location.distance(address.location)
        return Decimal(str(distance.km)).quantize(Decimal('0.01'))

    def _create_payment_session(self, order: Order) -> str:
        """
        إنشاء جلسة دفع مع Tap Connect (Split Payment)

        يستخدم Tap Connect لدعم Split Payment التلقائي:
        - دفع واحد من العميل
        - تقسيم تلقائي للمبالغ (المورد + السائق + المنصة)
        """
        import logging
        from apps.finance.integrations.tap import tap_client, TapPaymentRequest, TapDestination
        from apps.finance.services import commission_service

        logger = logging.getLogger(__name__)

        tap_config = getattr(settings, 'TAP_PAYMENT_CONFIG', {})
        test_mode = tap_config.get('TEST_MODE', settings.DEBUG)

        # وضع الاختبار - رابط وهمي يعمل
        if test_mode:
            from django.core.cache import cache
            import uuid

            session_id = str(uuid.uuid4())
            cache.set(
                f'payment_session:{session_id}',
                {
                    'order_id': str(order.id),
                    'amount': str(order.total_amount),
                    'status': 'pending',
                    'test_mode': True,
                },
                timeout=3600
            )

            base_url = tap_config.get('CALLBACK_BASE_URL', 'http://localhost:8000')
            payment_url = f'{base_url}/api/payments/test/{session_id}/'

            logger.info(f'[TAP TEST] Payment session created: {session_id} for order {order.id}')
            return payment_url

        # الإنتاج - استخدام Tap Connect
        try:
            # حساب التوزيعات - 🔑 مع مراعاة نوع السائق
            driver_id = None
            driver_type = None
            if hasattr(order, 'delivery') and order.delivery:
                driver_id = str(order.delivery.driver_id) if order.delivery.driver_id else None
                driver_type = order.delivery.driver_type
            
            split = commission_service.calculate_split(
                order_amount=order.subtotal,
                delivery_amount=order.delivery_fee or Decimal('0'),
                vendor_id=str(order.vendor_id),
                driver_id=driver_id,
                driver_type=driver_type,  # 🔑 NEW: تمرير نوع السائق
            )

            # تحضير وجهات التقسيم
            destinations = []
            
            # المورد
            if order.vendor.tap_account_id:
                vendor_amount = split['vendor_payout']
                destinations.append(
                    TapDestination(
                        id=order.vendor.tap_account_id,
                        amount=vendor_amount,
                        description=f'حصة المورد - طلب {order.order_number}'
                    )
                )
                logger.info(f'Vendor destination: {order.vendor.tap_account_id} - {vendor_amount} SAR')
            else:
                logger.warning(f'Vendor {order.vendor_id} does not have tap_account_id - payment will go to platform')

            # السائق (إن وجد) - 🔑 فقط إذا كان EXTERNAL
            driver_tap_id = None
            try:
                delivery = order.delivery
                if (delivery and 
                    delivery.driver_id and 
                    delivery.driver_type == OrderDelivery.DriverType.EXTERNAL):  # 🔑 فقط EXTERNAL
                    driver = delivery.driver
                    # 🔑 البحث عن Store للسائق (من نوع LOGISTICS)
                    from apps.stores.models import Store, StoreType
                    driver_store = Store.objects.filter(
                        owner=driver,
                        store_type=StoreType.LOGISTICS
                    ).first()
                    
                    if driver_store and driver_store.tap_account_id:
                        # استخدام Store.tap_account_id
                        driver_tap_id = driver_store.tap_account_id
                    elif hasattr(driver, 'driver_profile') and driver.driver_profile.tap_account_id:
                        # fallback: استخدام driver_profile.tap_account_id (للتوافق مع البيانات القديمة)
                        driver_tap_id = driver.driver_profile.tap_account_id
                        logger.warning(f"Driver {driver.id} (EXTERNAL) has no Store.tap_account_id - using driver_profile.tap_account_id")
                    else:
                        driver_tap_id = None
                        
                    if driver_tap_id and split['driver_payout'] > 0:
                        destinations.append(
                            TapDestination(
                                id=driver_tap_id,
                                amount=split['driver_payout'],
                                description=f'حصة السائق - طلب {order.order_number}'
                            )
                        )
                        logger.info(f'Driver destination: {driver_tap_id} - {split["driver_payout"]} SAR')
                # إذا كان INTERNAL: delivery_fee يذهب للمورد (تم إضافته في vendor_payout)
            except Exception:
                # OrderDelivery may not exist yet
                pass

            # إعداد بيانات الدفع
            callback_url = tap_config.get('CALLBACK_URL', 'https://api.diwani.sa/payments/callback/')
            redirect_url = tap_config.get('REDIRECT_URL', 'https://diwani.sa/payment/result/')

            # إنشاء طلب الدفع مع Tap Connect
            payment_request = TapPaymentRequest(
                amount=order.total_amount,
                currency='SAR',
                customer_id=None,  # يمكن إضافة customer_id إذا كان موجود في Tap
                customer_email=order.customer.email or '',
                customer_phone=str(order.customer.phone_number),
                description=f'طلب رقم {order.order_number}',
                reference_id=str(order.id),
                destinations=destinations,
                redirect_url=redirect_url,
                post_url=callback_url,
                metadata={
                    'order_id': str(order.id),
                    'order_number': order.order_number or str(order.id),
                    'customer_id': str(order.customer_id),
                    'vendor_id': str(order.vendor_id),
                    'split_details': {
                        'vendor_payout': str(split['vendor_payout']),
                        'driver_payout': str(split['driver_payout']),
                        'platform_revenue': str(split['platform_revenue']),
                    }
                }
            )

            # إنشاء الدفع عبر Tap Connect
            payment_response = tap_client.create_payment(payment_request)

            # حفظ معرف العملية
            order.payment_reference = payment_response.id
            order.save(update_fields=['payment_reference'])

            logger.info(f'Tap Connect payment created: {payment_response.id} for order {order.id}')
            logger.info(f'Split destinations: {len(destinations)} destinations configured')

            return payment_response.payment_url or payment_response.transaction_url or ''

        except Exception as e:
            logger.error(f'Tap Connect payment creation failed: {e}', exc_info=True)
            # Fallback إلى الطريقة القديمة إذا فشل Tap Connect
            logger.warning('Falling back to legacy Tap payment method')
            return self._create_payment_session_legacy(order)

    def _create_transaction(
        self,
        order: Order,
        transaction_id: str,
        amount: Decimal
    ):
        """إنشاء معاملة مالية"""
        from apps.finance.models import Transaction

        Transaction.objects.create(
            order=order,
            amount=amount,
            transaction_type='payment',
            status='completed',
            payment_gateway='tap',
            gateway_transaction_id=transaction_id,
        )

    def _process_refund(
        self,
        order: Order,
        amount: Decimal,
        user
    ):
        """
        معالجة الاسترداد (Legacy - يستخدم SplitRefundService الآن)
        
        ملاحظة: هذا method محفوظ للتوافق مع الكود القديم.
        للاستخدام الجديد، استخدم split_refund_service.request_refund() مباشرة.
        """
        import logging
        logger = logging.getLogger(__name__)
        
        # استخدام SplitRefundService للاسترداد
        try:
            refund = split_refund_service.request_refund(
                order=order,
                customer=user,
                refund_amount=amount,
                reason=CancellationReason.CUSTOMER_REQUEST,
                reason_details='إلغاء طلب تلقائي',
            )
            
            # إذا لم يتطلب موافقة، معالجة مباشرة
            if not refund.requires_vendor_approval:
                split_refund_service.process_refund(refund)
            
            logger.info(f'Refund requested via SplitRefundService: {refund.id}')
            return refund
            
        except Exception as e:
            logger.error(f'Error processing refund via SplitRefundService: {e}')
            # Fallback للكود القديم (للحالات الاستثنائية)
            raise

    def _send_order_notifications(self, order: Order, event: str):
        """
        إرسال إشعارات الطلب

        يرسل إشعارات للعميل والتاجر حسب الحدث
        """
        import asyncio
        import logging

        logger = logging.getLogger(__name__)

        # قوالب الإشعارات
        notification_templates = {
            'confirmed': {
                'customer': {
                    'title': 'تم تأكيد طلبك ✅',
                    'body': f'تم تأكيد طلبك رقم {order.order_number or order.id}. سيتم تجهيزه قريباً.',
                },
                'vendor': {
                    'title': 'طلب جديد 🛒',
                    'body': f'لديك طلب جديد رقم {order.order_number or order.id} بقيمة {order.total_amount} ر.س',
                },
            },
            'accepted': {
                'customer': {
                    'title': 'تم قبول طلبك 👍',
                    'body': f'قام التاجر بقبول طلبك رقم {order.order_number or order.id}. جاري التجهيز.',
                },
            },
            'processing': {
                'customer': {
                    'title': 'جاري تجهيز طلبك 📦',
                    'body': f'طلبك رقم {order.order_number or order.id} قيد التجهيز.',
                },
            },
            'ready': {
                'customer': {
                    'title': 'طلبك جاهز للتسليم 📦',
                    'body': f'طلبك رقم {order.order_number or order.id} جاهز وسيتم تسليمه قريباً.',
                },
            },
            'shipped': {
                'customer': {
                    'title': 'طلبك في الطريق 🚚',
                    'body': f'طلبك رقم {order.order_number or order.id} في الطريق إليك.',
                },
            },
            'out_for_delivery': {
                'customer': {
                    'title': 'السائق في الطريق إليك 🚗',
                    'body': f'السائق في طريقه لتسليم طلبك رقم {order.order_number or order.id}.',
                },
            },
            'delivered': {
                'customer': {
                    'title': 'تم تسليم طلبك ✅',
                    'body': f'تم تسليم طلبك رقم {order.order_number or order.id} بنجاح. شكراً لك!',
                },
                'vendor': {
                    'title': 'تم تسليم الطلب ✅',
                    'body': f'تم تسليم الطلب رقم {order.order_number or order.id} للعميل بنجاح.',
                },
            },
            'cancelled': {
                'customer': {
                    'title': 'تم إلغاء طلبك ❌',
                    'body': f'تم إلغاء طلبك رقم {order.order_number or order.id}. إذا تم الدفع سيتم إرجاع المبلغ.',
                },
                'vendor': {
                    'title': 'تم إلغاء الطلب ❌',
                    'body': f'تم إلغاء الطلب رقم {order.order_number or order.id}.',
                },
            },
        }

        templates = notification_templates.get(event, {})
        if not templates:
            logger.warning(f'No notification template for event: {event}')
            return

        # إرسال الإشعارات
        try:
            from apps.notifications.services import NotificationPayload, get_notification_service
            from apps.notifications.models import DeliveryChannel, NotificationCategory

            notification_service = get_notification_service()

            # إشعار للعميل
            if 'customer' in templates:
                customer_notification = templates['customer']

                async def send_customer_notification():
                    payload = NotificationPayload(
                        recipient_id=order.customer_id,
                        title=customer_notification['title'],
                        body=customer_notification['body'],
                        category=NotificationCategory.ORDER,
                        channels=[
                            DeliveryChannel.WEBSOCKET,
                            DeliveryChannel.PUSH,
                        ],
                        data={
                            'order_id': str(order.id),
                            'event': event,
                            'order_number': order.order_number or str(order.id),
                        },
                        action_url=f'/orders/{order.id}',
                    )
                    await notification_service.send(payload)

                # تشغيل async من sync context
                try:
                    loop = asyncio.get_event_loop()
                    if loop.is_running():
                        asyncio.create_task(send_customer_notification())
                    else:
                        loop.run_until_complete(send_customer_notification())
                except RuntimeError:
                    asyncio.run(send_customer_notification())

            # إشعار للتاجر
            if 'vendor' in templates:
                vendor_notification = templates['vendor']
                vendor_user_id = getattr(order.vendor, 'owner_id', None)

                if vendor_user_id:
                    async def send_vendor_notification():
                        payload = NotificationPayload(
                            recipient_id=vendor_user_id,
                            title=vendor_notification['title'],
                            body=vendor_notification['body'],
                            category=NotificationCategory.ORDER,
                            channels=[
                                DeliveryChannel.WEBSOCKET,
                                DeliveryChannel.PUSH,
                            ],
                            data={
                                'order_id': str(order.id),
                                'event': event,
                            },
                            action_url=f'/vendor/orders/{order.id}',
                        )
                        await notification_service.send(payload)

                    try:
                        loop = asyncio.get_event_loop()
                        if loop.is_running():
                            asyncio.create_task(send_vendor_notification())
                        else:
                            loop.run_until_complete(send_vendor_notification())
                    except RuntimeError:
                        asyncio.run(send_vendor_notification())

            logger.info(f'Order notifications sent for order {order.id}, event: {event}')

        except ImportError as e:
            logger.warning(f'Notifications module not available: {e}')
        except Exception as e:
            logger.error(f'Failed to send order notifications: {e}')

    def _get_valid_transitions(self, current_status: str) -> List[str]:
        """الحصول على التحويلات الصالحة للحالة"""
        transitions = {
            OrderStatus.DRAFT: [OrderStatus.PENDING_PAYMENT, OrderStatus.CANCELLED],
            OrderStatus.PENDING_PAYMENT: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED, OrderStatus.FAILED],
            OrderStatus.CONFIRMED: [OrderStatus.ACCEPTED, OrderStatus.CANCELLED],
            OrderStatus.ACCEPTED: [OrderStatus.PROCESSING, OrderStatus.CANCELLED],
            OrderStatus.PROCESSING: [OrderStatus.PREPARING, OrderStatus.CANCELLED],
            OrderStatus.PREPARING: [OrderStatus.READY],
            OrderStatus.READY: [OrderStatus.SHIPPED, OrderStatus.OUT_FOR_DELIVERY],
            OrderStatus.SHIPPED: [OrderStatus.OUT_FOR_DELIVERY, OrderStatus.DELIVERED],
            OrderStatus.OUT_FOR_DELIVERY: [OrderStatus.DELIVERED, OrderStatus.FAILED],
            OrderStatus.DELIVERED: [OrderStatus.COMPLETED],
            OrderStatus.COMPLETED: [],
            OrderStatus.CANCELLED: [],
        }
        return transitions.get(current_status, [])


# =============================================
# خدمة التوصيل
# =============================================

class DeliveryService:
    """خدمة إدارة التوصيل"""

    def assign_driver(
        self,
        delivery: OrderDelivery,
        driver,
        admin_user=None
    ) -> bool:
        """تعيين سائق للتوصيل"""
        delivery.driver = driver
        delivery.status = OrderDelivery.DeliveryStatus.ASSIGNED
        delivery.assigned_at = timezone.now()
        delivery.save()

        # تحديث حالة السائق
        if hasattr(driver, 'driver_profile'):
            driver.driver_profile.current_order = delivery.order_id
            driver.driver_profile.is_available = False
            driver.driver_profile.save()

        # إرسال إشعار للسائق
        try:
            from apps.notifications.services import notification_service
            import asyncio

            # بيانات الإشعار
            notification_data = {
                'type': 'driver_assigned',
                'title': 'طلب توصيل جديد',
                'body': f'تم تعيينك لتوصيل الطلب رقم {delivery.order.order_number}',
                'data': {
                    'order_id': str(delivery.order_id),
                    'order_number': delivery.order.order_number or str(delivery.order.id),
                    'delivery_id': str(delivery.id),
                    'pickup_address': delivery.order.vendor.address if hasattr(delivery.order.vendor, 'address') else '',
                    'delivery_address': str(delivery.delivery_address) if delivery.delivery_address else '',
                    'action': 'view_delivery',
                },
                'channels': ['push', 'sms'],
                'priority': 'high',
            }

            # إرسال الإشعار
            loop = asyncio.new_event_loop()
            asyncio.set_event_loop(loop)
            try:
                loop.run_until_complete(
                    notification_service.send_to_user(
                        user_id=str(driver.id),
                        **notification_data
                    )
                )
            finally:
                loop.close()

        except Exception as e:
            # تسجيل الخطأ ولكن لا نفشل العملية
            import logging
            logger = logging.getLogger(__name__)
            logger.warning(f"فشل إرسال إشعار السائق: {e}")

        return True

    def update_location(
        self,
        delivery: OrderDelivery,
        latitude: float,
        longitude: float,
        accuracy: float = None,
        speed: float = None,
        heading: float = None
    ):
        """تحديث موقع التوصيل"""
        from django.contrib.gis.geos import Point
        from .models import DeliveryTrackingPoint

        location = Point(longitude, latitude, srid=4326)

        # تحديث الموقع الحالي
        delivery.current_location = location
        delivery.last_location_update = timezone.now()
        delivery.save(update_fields=['current_location', 'last_location_update'])

        # تسجيل نقطة التتبع
        DeliveryTrackingPoint.objects.create(
            delivery=delivery,
            location=location,
            latitude=latitude,
            longitude=longitude,
            accuracy=accuracy,
            speed=speed,
            heading=heading,
        )

    def mark_picked_up(self, delivery: OrderDelivery, driver) -> bool:
        """تسجيل استلام الطلب"""
        delivery.status = OrderDelivery.DeliveryStatus.PICKED_UP
        delivery.picked_up_at = timezone.now()
        delivery.save()

        # تحديث حالة الطلب
        delivery.order.update_status(OrderStatus.OUT_FOR_DELIVERY, driver, 'السائق استلم الطلب')

        return True

    def mark_delivered(
        self,
        delivery: OrderDelivery,
        driver,
        recipient_name: str = '',
        photo=None,
        signature=None,
        notes: str = ''
    ) -> bool:
        """تسجيل تسليم الطلب"""
        delivery.status = OrderDelivery.DeliveryStatus.DELIVERED
        delivery.delivered_at = timezone.now()
        delivery.recipient_name = recipient_name
        delivery.delivery_notes = notes

        if photo:
            delivery.delivery_photo = photo
        if signature:
            delivery.signature = signature

        delivery.save()

        # تحديث حالة الطلب
        delivery.order.update_status(OrderStatus.DELIVERED, driver, 'تم تسليم الطلب')

        # تحرير السائق
        if hasattr(driver, 'driver_profile'):
            driver.driver_profile.current_order = None
            driver.driver_profile.is_available = True
            driver.driver_profile.total_deliveries += 1
            driver.driver_profile.save()

        return True

    def mark_failed(
        self,
        delivery: OrderDelivery,
        driver,
        reason: str
    ) -> bool:
        """تسجيل فشل التوصيل"""
        delivery.attempts += 1
        delivery.last_attempt_at = timezone.now()
        delivery.failure_reason = reason

        if delivery.attempts >= delivery.max_attempts:
            delivery.status = OrderDelivery.DeliveryStatus.FAILED
            delivery.order.update_status(OrderStatus.FAILED, driver, f'فشل التوصيل: {reason}')
        else:
            # جدولة محاولة أخرى
            pass

        delivery.save()

        return True

    def get_nearby_orders(
        self,
        driver,
        latitude: float,
        longitude: float,
        radius_km: float = 10
    ) -> List[OrderDelivery]:
        """الحصول على الطلبات القريبة"""
        from django.contrib.gis.geos import Point
        from django.contrib.gis.measure import D

        location = Point(longitude, latitude, srid=4326)

        return OrderDelivery.objects.filter(
            status=OrderDelivery.DeliveryStatus.PENDING,
            order__status=OrderStatus.READY,
            order__vendor__location__distance_lte=(location, D(km=radius_km))
        ).select_related('order', 'order__vendor', 'order__delivery_address')


# =============================================
# خدمة Split Refund
# =============================================

class SplitRefundService:
    """
    خدمة معالجة Split Refunds
    
    يدير:
    - حساب Split Refund بناءً على التوزيعات الأصلية
    - إنشاء RefundDistribution records
    - إنشاء RefundApproval records
    - معالجة الموافقات
    - توزيع الإرجاع على الأطراف
    """

    def __init__(self):
        import logging
        self.logger = logging.getLogger(__name__)

    def calculate_split_refund(
        self,
        order: Order,
        refund_amount: Decimal
    ) -> Dict[str, Decimal]:
        """
        حساب Split Refund من Order مباشرة
        
        يحسب:
        - vendor_refund: حصة المورد المراد خصمها
        - driver_refund: حصة السائق المراد خصمها
        - platform_refund: حصة المنصة المراد خصمها
        
        يعتمد على:
        - التوزيعات الأصلية من Order.vendor_commission, etc.
        - نسبة refund_amount من total_amount
        """
        # التحقق من صحة المبلغ
        if refund_amount <= 0:
            raise ValueError("Refund amount must be greater than zero")
        
        # 🔑 استخدام paid_amount بدلاً من total_amount للدقة المالية
        # إذا كان الطلب PARTIALLY_PAID، يجب استخدام paid_amount
        base_amount = order.paid_amount if order.paid_amount > 0 else order.total_amount
        
        if base_amount <= 0:
            self.logger.warning(f"Order {order.id} has zero base amount (paid: {order.paid_amount}, total: {order.total_amount})")
            return {
                'customer_refund': Decimal('0'),
                'vendor_refund': Decimal('0'),
                'driver_refund': Decimal('0'),
                'platform_refund': Decimal('0'),
                'refund_ratio': Decimal('0'),
            }
        
        # 🔑 التحقق من أن refund_amount لا يتجاوز base_amount
        if refund_amount > base_amount:
            raise ValueError(f"Refund amount ({refund_amount}) cannot exceed base amount ({base_amount})")

        # حساب نسبة الإرجاع بناءً على base_amount
        refund_ratio = refund_amount / base_amount

        # 🔑 منطق السائقين - CRITICAL
        # تحديد نوع السائق من delivery
        driver_type = None
        if hasattr(order, 'delivery') and order.delivery:
            driver_type = order.delivery.driver_type
        
        # حساب vendor_payout الأصلي
        vendor_payout_original = order.subtotal - order.vendor_commission

        # حساب driver_payout الأصلي (فقط إذا كان EXTERNAL)
        driver_payout_original = Decimal('0')
        if driver_type == OrderDelivery.DriverType.EXTERNAL:
            # سائق حر/شركة نقل - المال له
            driver_payout_original = (order.delivery_fee or Decimal('0')) - order.driver_commission
        elif driver_type == OrderDelivery.DriverType.INTERNAL:
            # سائق المورد - المال للمورد (delivery_fee يذهب للمورد بالكامل)
            # لا نخصم من السائق، بل نضيف delivery_fee للمورد
            vendor_payout_original += (order.delivery_fee or Decimal('0'))

        # حساب platform_revenue الأصلي
        platform_revenue_original = order.vendor_commission
        if driver_type == OrderDelivery.DriverType.EXTERNAL:
            platform_revenue_original += order.driver_commission
        # إذا كان INTERNAL، لا يوجد driver_commission (delivery_fee للمورد بالكامل)

        # تطبيق النسبة على جميع التوزيعات
        vendor_refund = (vendor_payout_original * refund_ratio).quantize(Decimal('0.01'))
        driver_refund = (driver_payout_original * refund_ratio).quantize(Decimal('0.01'))
        platform_refund = (platform_revenue_original * refund_ratio).quantize(Decimal('0.01'))

        # التحقق من أن المجموع يساوي refund_amount (مع التسامح للتقريب)
        total_refund = vendor_refund + driver_refund + platform_refund
        difference = refund_amount - total_refund

        # 🔑 تصحيح الفرق بسبب التقريب - توزيع ذكي
        if abs(difference) >= Decimal('0.01'):
            # إذا كان الفرق موجباً (المجموع أقل من refund_amount)
            if difference > 0:
                # إضافة الفرق لـ platform_refund (المنصة تتحمل الفرق)
                platform_refund += difference
            else:
                # إذا كان الفرق سالباً (المجموع أكبر من refund_amount)
                # توزيع الفرق على الأطراف بشكل متناسب
                total_distributed = abs(vendor_refund) + abs(driver_refund) + abs(platform_refund)
                if total_distributed > 0:
                    # توزيع الفرق بنسبة مساهمة كل طرف
                    vendor_ratio = abs(vendor_refund) / total_distributed if total_distributed > 0 else Decimal('0')
                    driver_ratio = abs(driver_refund) / total_distributed if total_distributed > 0 else Decimal('0')
                    platform_ratio = abs(platform_refund) / total_distributed if total_distributed > 0 else Decimal('0')
                    
                    vendor_refund += difference * vendor_ratio
                    driver_refund += difference * driver_ratio
                    platform_refund += difference * platform_ratio
                else:
                    # إذا كانت جميع القيم صفر، إضافة الفرق لـ platform_refund
                    platform_refund += difference
            
            # التأكد من أن القيم غير سالبة (لا يمكن خصم أكثر من المتاح)
            vendor_refund = max(Decimal('0'), vendor_refund).quantize(Decimal('0.01'))
            driver_refund = max(Decimal('0'), driver_refund).quantize(Decimal('0.01'))
            platform_refund = max(Decimal('0'), platform_refund).quantize(Decimal('0.01'))
            
            # إعادة التحقق من المجموع بعد التصحيح
            total_refund = vendor_refund + driver_refund + platform_refund
            final_difference = refund_amount - total_refund
            
            # إذا كان لا يزال هناك فرق، إضافته لـ platform_refund (آخر حل)
            if abs(final_difference) >= Decimal('0.01'):
                platform_refund += final_difference
                platform_refund = max(Decimal('0'), platform_refund).quantize(Decimal('0.01'))

        return {
            'customer_refund': refund_amount,
            'vendor_refund': vendor_refund,
            'driver_refund': driver_refund,
            'platform_refund': platform_refund,
            'refund_ratio': refund_ratio,
        }

    @transaction.atomic
    def request_refund(
        self,
        order: Order,
        customer,
        refund_amount: Decimal,
        reason: str,
        reason_details: str = '',
        evidence_images: Optional[List[str]] = None,
        item: Optional[OrderItem] = None
    ) -> OrderRefund:
        """
        طلب إرجاع
        
        الخطوات:
        1. التحقق من صحة الطلب
        2. حساب Split Refund
        3. إنشاء OrderRefund
        4. إنشاء RefundDistribution records
        5. إنشاء RefundApproval records (إذا كان ParentOrder)
        6. إرسال إشعارات
        """
        from apps.stores.models import Store
        from apps.notifications.services import get_notification_service

        # التحقق من صحة الطلب
        if refund_amount <= 0:
            raise ValueError("Refund amount must be greater than zero")

        # التحقق من وجود refund مسبق
        existing_refund = OrderRefund.objects.filter(
            order=order,
            status__in=[
                OrderRefund.RefundStatus.REQUESTED,
                OrderRefund.RefundStatus.APPROVED,
                OrderRefund.RefundStatus.PROCESSING
            ]
        ).first()
        
        if existing_refund:
            raise ValueError(f"Order already has an active refund request (ID: {existing_refund.id})")

        # استخدام paid_amount بدلاً من total_amount
        if refund_amount > order.paid_amount:
            raise ValueError(f"Refund amount ({refund_amount}) cannot exceed paid amount ({order.paid_amount})")

        if order.payment_status not in [PaymentStatus.PAID, PaymentStatus.PARTIALLY_PAID]:
            raise ValueError("Order must be paid or partially paid to request refund")

        # حساب Split Refund
        split_refund = self.calculate_split_refund(order, refund_amount)

        # إنشاء OrderRefund
        refund = OrderRefund.objects.create(
            order=order,
            item=item,
            amount=refund_amount,
            status=OrderRefund.RefundStatus.REQUESTED,
            reason=reason,
            reason_details=reason_details,
            evidence_images=evidence_images or [],
            requested_by=customer,
            requires_vendor_approval=True,
            auto_approve_after_days=7,
            split_details=split_refund,
        )

        # إنشاء RefundDistribution records
        distributions = []

        # Customer refund (من Tap)
        distributions.append(
            RefundDistribution.objects.create(
                refund=refund,
                recipient_type=RefundDistribution.RecipientType.CUSTOMER,
                recipient_id=None,
                original_amount=order.total_amount,
                refund_amount=split_refund['customer_refund'],
                status=RefundDistribution.DistributionStatus.PENDING,
            )
        )

        # 🔑 منطق السائقين - CRITICAL: تحديد نوع السائق أولاً
        driver_id = None
        driver_type = None
        if hasattr(order, 'delivery') and order.delivery:
            driver_id = order.delivery.driver_id
            driver_type = order.delivery.driver_type

        # Vendor refund (خصم من رصيده)
        # 🔑 حساب vendor_payout الأصلي بناءً على نوع السائق
        vendor_payout_original = order.subtotal - order.vendor_commission
        if driver_type == OrderDelivery.DriverType.INTERNAL:
            # سائق المورد: delivery_fee يذهب للمورد بالكامل
            vendor_payout_original += (order.delivery_fee or Decimal('0'))
        
        if order.vendor and split_refund['vendor_refund'] > 0:
            distributions.append(
                RefundDistribution.objects.create(
                    refund=refund,
                    recipient_type=RefundDistribution.RecipientType.VENDOR,
                    recipient_id=order.vendor.id,
                    original_amount=vendor_payout_original,  # ✅ استخدام القيمة الصحيحة
                    refund_amount=split_refund['vendor_refund'],
                    status=RefundDistribution.DistributionStatus.PENDING,
                )
            )

        # Driver refund (خصم من رصيده) - 🔑 فقط إذا كان EXTERNAL
        
        # 🔑 منطق السائقين: فقط EXTERNAL يخصم منه
        if (driver_id and 
            driver_type == OrderDelivery.DriverType.EXTERNAL and 
            split_refund['driver_refund'] > 0):
            distributions.append(
                RefundDistribution.objects.create(
                    refund=refund,
                    recipient_type=RefundDistribution.RecipientType.DRIVER,
                    recipient_id=str(driver_id),  # ✅ تحويل إلى string
                    original_amount=(order.delivery_fee or Decimal('0')) - order.driver_commission,
                    refund_amount=split_refund['driver_refund'],
                    status=RefundDistribution.DistributionStatus.PENDING,
                )
            )
        # إذا كان INTERNAL: لا ننشئ RefundDistribution للسائق (المال للمورد)

        # Platform refund (خصم من عمولتها)
        # 🔑 حساب platform_revenue الأصلي بناءً على نوع السائق
        platform_revenue_original = order.vendor_commission
        if driver_type == OrderDelivery.DriverType.EXTERNAL:
            platform_revenue_original += order.driver_commission
        # إذا كان INTERNAL، لا يوجد driver_commission
        
        if split_refund['platform_refund'] > 0:
            distributions.append(
                RefundDistribution.objects.create(
                    refund=refund,
                    recipient_type=RefundDistribution.RecipientType.PLATFORM,
                    recipient_id=None,
                    original_amount=platform_revenue_original,  # ✅ استخدام القيمة الصحيحة
                    refund_amount=split_refund['platform_refund'],
                    status=RefundDistribution.DistributionStatus.PENDING,
                )
            )

        # إذا كان ParentOrder، إنشاء RefundApproval لكل Child Order
        if order.is_parent:
            child_orders = order.child_orders.select_related('vendor', 'vendor__owner').all()
            for child_order in child_orders:
                if child_order.vendor:
                    RefundApproval.objects.create(
                        refund=refund,
                        order=child_order,
                        vendor=child_order.vendor,
                        status=RefundApproval.ApprovalStatus.PENDING,
                    )

                    # إرسال إشعار للمورد
                    try:
                        from apps.notifications.tasks import send_notification_task
                        send_notification_task.delay(
                            recipient_id=child_order.vendor.owner.id,
                            title='طلب إرجاع جديد',
                            body=f'طلب إرجاع جديد لطلب #{child_order.order_number or str(child_order.id)} بقيمة {refund.amount} ر.س',
                            category='refund_request',
                            priority=3,  # High priority
                            channels=['websocket', 'push'],
                            data={
                                'refund_id': str(refund.id),
                                'order_id': str(child_order.id),
                                'order_number': child_order.order_number or str(child_order.id),
                                'amount': str(refund.amount),
                            },
                            action_url=f'/vendor/refunds/{refund.id}',
                        )
                    except Exception as e:
                        self.logger.error(f"Failed to send notification to vendor {child_order.vendor.id}: {e}")

        # إذا كان طلب عادي (ليس ParentOrder)، إنشاء RefundApproval واحد
        elif order.vendor and refund.requires_vendor_approval:
            RefundApproval.objects.create(
                refund=refund,
                order=order,
                vendor=order.vendor,
                status=RefundApproval.ApprovalStatus.PENDING,
            )

            # إرسال إشعار للمورد
            try:
                from apps.notifications.tasks import send_notification_task
                send_notification_task.delay(
                    recipient_id=order.vendor.owner.id,
                    title='طلب إرجاع جديد',
                    body=f'طلب إرجاع جديد لطلب #{order.order_number or str(order.id)} بقيمة {refund.amount} ر.س',
                    category='refund_request',
                    priority=3,  # High priority
                    channels=['websocket', 'push'],
                    data={
                        'refund_id': str(refund.id),
                        'order_id': str(order.id),
                        'order_number': order.order_number or str(order.id),
                        'amount': str(refund.amount),
                    },
                    action_url=f'/vendor/refunds/{refund.id}',
                )
            except Exception as e:
                self.logger.error(f"Failed to send notification to vendor {order.vendor.id}: {e}")

        # حجز الأموال للاسترجاع (قبل الموافقة)
        # هذا يمنع المورد/السائق من سحب الأموال قبل معالجة الاسترجاع
        try:
            self._reserve_refund_amounts(refund, split_refund)
        except Exception as e:
            self.logger.error(f"Failed to reserve refund amounts: {e}")
            # لا نرفع Exception - يمكن معالجة الاسترجاع لاحقاً حتى لو فشل الحجز

        self.logger.info(f"Refund request created: {refund.id} for order {order.id}")
        return refund

    def _reserve_refund_amounts(
        self,
        refund: OrderRefund,
        split_refund: Dict[str, Decimal]
    ) -> bool:
        """
        حجز الأموال للاسترجاع قبل الموافقة
        
        هذا يمنع المورد/السائق من سحب الأموال قبل معالجة الاسترجاع
        """
        from apps.finance.models import VendorBalance
        from apps.stores.models import Store
        from apps.users.models import User

        # حجز مبلغ المورد
        if refund.order.vendor and split_refund.get('vendor_refund', Decimal('0')) > 0:
            try:
                vendor = refund.order.vendor
                owner_id = abs(hash(vendor.owner.id)) if hasattr(vendor, 'owner') and vendor.owner else abs(hash(str(vendor.id)))
                
                balance, _ = VendorBalance.objects.select_for_update().get_or_create(
                    owner_type='vendor',
                    owner_id=owner_id,
                    defaults={
                        'available_balance': Decimal('0.00'),
                        'pending_balance': Decimal('0.00'),
                        'reserved_balance': Decimal('0.00'),
                    }
                )
                
                vendor_refund_amount = split_refund['vendor_refund']
                # التحقق من الرصيد المتاح (بما في ذلك المحجوز)
                total_available = balance.available_balance + balance.pending_balance - balance.reserved_balance
                
                if total_available >= vendor_refund_amount:
                    # حجز المبلغ
                    if balance.available_balance >= vendor_refund_amount:
                        balance.available_balance -= vendor_refund_amount
                    else:
                        remaining = vendor_refund_amount - balance.available_balance
                        balance.available_balance = Decimal('0.00')
                        balance.pending_balance -= remaining
                    
                    balance.reserved_balance += vendor_refund_amount
                    balance.save(update_fields=['available_balance', 'pending_balance', 'reserved_balance', 'updated_at'])
                    self.logger.info(f"Reserved {vendor_refund_amount} for refund {refund.id} from vendor {vendor.id}")
                else:
                    self.logger.warning(
                        f"Cannot reserve {vendor_refund_amount} for vendor {vendor.id}: "
                        f"available {total_available}"
                    )
            except Exception as e:
                self.logger.error(f"Failed to reserve vendor balance for refund {refund.id}: {e}")

        # حجز مبلغ السائق - 🔑 فقط إذا كان EXTERNAL
        driver_id = None
        driver_type = None
        if hasattr(refund.order, 'delivery') and refund.order.delivery:
            driver_id = refund.order.delivery.driver_id
            driver_type = refund.order.delivery.driver_type
        
        # 🔑 منطق السائقين: فقط EXTERNAL يخصم منه
        if (driver_id and 
            driver_type == OrderDelivery.DriverType.EXTERNAL and
            split_refund.get('driver_refund', Decimal('0')) > 0):
            try:
                from apps.stores.models import Store, StoreType
                
                driver = User.objects.get(id=driver_id)
                # 🔑 البحث عن Store للسائق (من نوع LOGISTICS)
                driver_store = Store.objects.filter(
                    owner=driver,
                    store_type=StoreType.LOGISTICS
                ).first()
                
                if driver_store:
                    # استخدام Store كـ vendor
                    owner_id = abs(hash(driver_store.owner.id)) if hasattr(driver_store, 'owner') and driver_store.owner else abs(hash(str(driver_store.id)))
                    balance, _ = VendorBalance.objects.select_for_update().get_or_create(
                        owner_type='vendor',  # 🔑 vendor وليس driver
                        owner_id=owner_id,
                        defaults={
                            'available_balance': Decimal('0.00'),
                            'pending_balance': Decimal('0.00'),
                            'reserved_balance': Decimal('0.00'),
                        }
                    )
                else:
                    # إذا لم يوجد Store، استخدام User (للتوافق مع البيانات القديمة)
                    self.logger.warning(f"Driver {driver_id} (EXTERNAL) has no Store - using User balance")
                    owner_id = abs(hash(driver.id))
                    balance, _ = VendorBalance.objects.select_for_update().get_or_create(
                        owner_type='driver',  # fallback
                        owner_id=owner_id,
                        defaults={
                            'available_balance': Decimal('0.00'),
                            'pending_balance': Decimal('0.00'),
                            'reserved_balance': Decimal('0.00'),
                        }
                    )
                
                driver_refund_amount = split_refund['driver_refund']
                total_available = balance.available_balance + balance.pending_balance - balance.reserved_balance
                
                if total_available >= driver_refund_amount:
                    if balance.available_balance >= driver_refund_amount:
                        balance.available_balance -= driver_refund_amount
                    else:
                        remaining = driver_refund_amount - balance.available_balance
                        balance.available_balance = Decimal('0.00')
                        balance.pending_balance -= remaining
                    
                    balance.reserved_balance += driver_refund_amount
                    balance.save(update_fields=['available_balance', 'pending_balance', 'reserved_balance', 'updated_at'])
                    self.logger.info(f"Reserved {driver_refund_amount} for refund {refund.id} from driver {driver_id}")
                else:
                    self.logger.warning(
                        f"Cannot reserve {driver_refund_amount} for driver {driver_id}: "
                        f"available {total_available}"
                    )
            except Exception as e:
                self.logger.error(f"Failed to reserve driver balance for refund {refund.id}: {e}")

        return True

    def _release_reserved_amounts(
        self,
        refund: OrderRefund
    ) -> bool:
        """
        إطلاق الأموال المحجوزة للاسترجاع
        
        يُستدعى عند رفض الاسترجاع أو إلغائه
        """
        from apps.finance.models import VendorBalance
        from apps.stores.models import Store
        from apps.users.models import User

        split_refund = refund.split_details or {}

        # إطلاق مبلغ المورد
        if refund.order.vendor and split_refund.get('vendor_refund', Decimal('0')) > 0:
            try:
                vendor = refund.order.vendor
                owner_id = abs(hash(vendor.owner.id)) if hasattr(vendor, 'owner') and vendor.owner else abs(hash(str(vendor.id)))
                
                balance = VendorBalance.objects.select_for_update().get(
                    owner_type='vendor',
                    owner_id=owner_id
                )
                
                vendor_refund_amount = split_refund['vendor_refund']
                if balance.reserved_balance >= vendor_refund_amount:
                    balance.reserved_balance -= vendor_refund_amount
                    balance.available_balance += vendor_refund_amount
                    balance.save(update_fields=['available_balance', 'reserved_balance', 'updated_at'])
                    self.logger.info(f"Released {vendor_refund_amount} reserved for refund {refund.id} from vendor {vendor.id}")
            except Exception as e:
                self.logger.error(f"Failed to release vendor reserved balance for refund {refund.id}: {e}")

        # إطلاق مبلغ السائق - 🔑 فقط إذا كان EXTERNAL
        driver_id = None
        driver_type = None
        if hasattr(refund.order, 'delivery') and refund.order.delivery:
            driver_id = refund.order.delivery.driver_id
            driver_type = refund.order.delivery.driver_type
        
        # 🔑 منطق السائقين: فقط EXTERNAL يخصم منه
        if (driver_id and 
            driver_type == OrderDelivery.DriverType.EXTERNAL and
            split_refund.get('driver_refund', Decimal('0')) > 0):
            try:
                from apps.stores.models import Store, StoreType
                
                driver = User.objects.get(id=driver_id)
                # 🔑 البحث عن Store للسائق (من نوع LOGISTICS)
                driver_store = Store.objects.filter(
                    owner=driver,
                    store_type=StoreType.LOGISTICS
                ).first()
                
                if driver_store:
                    # استخدام Store كـ vendor
                    owner_id = abs(hash(driver_store.owner.id)) if hasattr(driver_store, 'owner') and driver_store.owner else abs(hash(str(driver_store.id)))
                    balance = VendorBalance.objects.select_for_update().get(
                        owner_type='vendor',  # 🔑 vendor وليس driver
                        owner_id=owner_id
                    )
                else:
                    # إذا لم يوجد Store، استخدام User (للتوافق مع البيانات القديمة)
                    self.logger.warning(f"Driver {driver_id} (EXTERNAL) has no Store - using User balance")
                    owner_id = abs(hash(driver.id))
                    balance = VendorBalance.objects.select_for_update().get(
                        owner_type='driver',  # fallback
                        owner_id=owner_id
                    )
                
                driver_refund_amount = split_refund['driver_refund']
                if balance.reserved_balance >= driver_refund_amount:
                    balance.reserved_balance -= driver_refund_amount
                    balance.available_balance += driver_refund_amount
                    balance.save(update_fields=['available_balance', 'reserved_balance', 'updated_at'])
                    self.logger.info(f"Released {driver_refund_amount} reserved for refund {refund.id} from driver {driver_id}")
            except Exception as e:
                self.logger.error(f"Failed to release driver reserved balance for refund {refund.id}: {e}")

        return True

    @transaction.atomic
    def approve_refund(
        self,
        refund: OrderRefund,
        vendor: 'Store',
        order: Optional[Order] = None,
        notes: str = ''
    ) -> bool:
        """
        موافقة المورد على الإرجاع
        
        الخطوات:
        1. تحديث RefundApproval status
        2. التحقق من موافقة جميع الموردين (إذا ParentOrder)
        3. إذا وافق الجميع، بدء process_refund()
        """
        from apps.stores.models import Store

        # البحث عن RefundApproval
        if order:
            approval = RefundApproval.objects.filter(
                refund=refund,
                order=order,
                vendor=vendor,
                status=RefundApproval.ApprovalStatus.PENDING
            ).first()
        else:
            approval = RefundApproval.objects.filter(
                refund=refund,
                vendor=vendor,
                status=RefundApproval.ApprovalStatus.PENDING
            ).first()

        if not approval:
            raise ValueError("Refund approval not found or already processed")

        # استخدام select_for_update لحماية من race conditions
        refund = OrderRefund.objects.select_for_update().get(id=refund.id)

        # التحقق من حالة الاسترداد
        if refund.status not in [OrderRefund.RefundStatus.REQUESTED]:
            raise ValueError(f"Cannot approve refund with status: {refund.status}")

        # تحديث الموافقة
        approval.status = RefundApproval.ApprovalStatus.APPROVED
        approval.response_notes = notes
        approval.responded_at = timezone.now()
        approval.save()

        # التحقق من موافقة جميع الموردين (إذا ParentOrder)
        parent_order = refund.order
        if parent_order.is_parent:
            pending_approvals = RefundApproval.objects.filter(
                refund=refund,
                status=RefundApproval.ApprovalStatus.PENDING
            ).select_related('order', 'vendor').count()

            if pending_approvals == 0:
                # جميع الموردين وافقوا، بدء معالجة الإرجاع
                self.process_refund(refund)
        else:
            # طلب عادي، بدء معالجة الإرجاع مباشرة
            self.process_refund(refund)

        # إرسال إشعار للعميل بالموافقة
        try:
            from apps.notifications.tasks import send_notification_task
            send_notification_task.delay(
                recipient_id=refund.order.customer.id,
                title='تمت الموافقة على طلب الإرجاع',
                body=f'تمت موافقة المورد على طلب الإرجاع لطلب #{refund.order.order_number or str(refund.order.id)}. جاري معالجة الاسترداد...',
                category='refund_approved',
                priority=2,
                channels=['websocket', 'push'],
                data={
                    'refund_id': str(refund.id),
                    'order_id': str(refund.order.id),
                    'order_number': refund.order.order_number or str(refund.order.id),
                },
                action_url=f'/orders/{refund.order.id}/refund/status',
            )
        except Exception as e:
            self.logger.error(f"Failed to send notification to customer: {e}")

        self.logger.info(f"Refund approved by vendor {vendor.id} for refund {refund.id}")
        return True

    @transaction.atomic
    def reject_refund(
        self,
        refund: OrderRefund,
        vendor: 'Store',
        order: Optional[Order] = None,
        reason: str = ''
    ) -> bool:
        """
        رفض المورد للإرجاع
        
        الخطوات:
        1. تحديث RefundApproval status
        2. إرسال إشعار للعميل
        3. إرسال إشعار للإدارة
        """
        from apps.notifications.services import get_notification_service

        # البحث عن RefundApproval
        if order:
            approval = RefundApproval.objects.filter(
                refund=refund,
                order=order,
                vendor=vendor,
                status=RefundApproval.ApprovalStatus.PENDING
            ).first()
        else:
            approval = RefundApproval.objects.filter(
                refund=refund,
                vendor=vendor,
                status=RefundApproval.ApprovalStatus.PENDING
            ).first()

        if not approval:
            raise ValueError("Refund approval not found or already processed")

        # استخدام select_for_update لحماية من race conditions
        refund = OrderRefund.objects.select_for_update().get(id=refund.id)

        # التحقق من حالة الاسترداد
        if refund.status not in [OrderRefund.RefundStatus.REQUESTED]:
            raise ValueError(f"Cannot reject refund with status: {refund.status}")

        # تحديث الرفض
        approval.status = RefundApproval.ApprovalStatus.REJECTED
        approval.rejection_reason = reason
        approval.responded_at = timezone.now()
        approval.save()

        # تحديث حالة الاسترداد (فقط إذا كان طلب عادي أو رفض الجميع)
        parent_order = refund.order
        if parent_order.is_parent:
            # التحقق من رفض جميع الموردين
            pending_approvals = RefundApproval.objects.filter(
                refund=refund,
                status=RefundApproval.ApprovalStatus.PENDING
            ).count()
            
            rejected_approvals = RefundApproval.objects.filter(
                refund=refund,
                status=RefundApproval.ApprovalStatus.REJECTED
            ).count()
            
            total_approvals = RefundApproval.objects.filter(refund=refund).count()
            
            # إذا رفض الجميع، تحديث حالة الاسترداد
            if rejected_approvals == total_approvals:
                refund.status = OrderRefund.RefundStatus.REJECTED
                refund.rejection_reason = reason
                refund.save()
            # إذا رفض vendor واحد فقط، يبقى REQUESTED
        else:
            # طلب عادي، رفض vendor واحد يرفض refund كاملاً
            refund.status = OrderRefund.RefundStatus.REJECTED
            refund.rejection_reason = reason
            refund.save()
            
            # إطلاق الأموال المحجوزة عند الرفض
            try:
                self._release_reserved_amounts(refund)
            except Exception as e:
                self.logger.error(f"Failed to release reserved amounts after rejection: {e}")

        # إرسال إشعار للعميل
        try:
            from apps.notifications.tasks import send_notification_task
            send_notification_task.delay(
                recipient_id=refund.order.customer.id,
                title='تم رفض طلب الإرجاع',
                body=f'تم رفض طلب الإرجاع لطلب #{refund.order.order_number or str(refund.order.id)}. السبب: {reason}',
                category='refund_rejected',
                priority=2,  # Normal priority
                channels=['websocket', 'push'],
                data={
                    'refund_id': str(refund.id),
                    'order_id': str(refund.order.id),
                    'order_number': refund.order.order_number or str(refund.order.id),
                    'rejection_reason': reason,
                },
                action_url=f'/orders/{refund.order.id}/refund/status',
            )
        except Exception as e:
            self.logger.error(f"Failed to send notification to customer: {e}")

        self.logger.info(f"Refund rejected by vendor {vendor.id} for refund {refund.id}")
        return True

    @transaction.atomic
    def process_refund(
        self,
        refund: OrderRefund
    ) -> bool:
        """
        معالجة الإرجاع بعد الموافقة
        
        الخطوات:
        1. إرجاع المبلغ للعميل من Tap
        2. خصم من رصيد المورد
        3. خصم من رصيد السائق
        4. خصم من رصيد المنصة
        5. تحديث جميع الحسابات
        6. تحديث RefundDistribution status
        """
        from apps.finance.integrations.tap import tap_client
        from apps.finance.services import ledger_service
        from django.conf import settings

        order = refund.order

        # التحقق من حالة الاسترداد
        if refund.status not in [OrderRefund.RefundStatus.APPROVED, OrderRefund.RefundStatus.REQUESTED]:
            raise ValueError(f"Cannot process refund with status: {refund.status}")
        
        # 🔑 التحقق من موافقة جميع الموردين (إذا ParentOrder)
        if order.is_parent:
            pending_approvals = RefundApproval.objects.filter(
                refund=refund,
                status=RefundApproval.ApprovalStatus.PENDING
            ).exists()
            
            if pending_approvals:
                raise ValueError("All vendor approvals must be received before processing ParentOrder refund")
            
            # التحقق من أن جميع الموافقات إما APPROVED أو REJECTED
            total_approvals = RefundApproval.objects.filter(refund=refund).count()
            approved_approvals = RefundApproval.objects.filter(
                refund=refund,
                status=RefundApproval.ApprovalStatus.APPROVED
            ).count()
            
            # إذا رفض الجميع، لا يمكن المعالجة
            if approved_approvals == 0 and total_approvals > 0:
                raise ValueError("Cannot process refund: all vendors rejected the refund request")

        # تحديث حالة الاسترداد
        refund.status = OrderRefund.RefundStatus.PROCESSING
        refund.save()

        # 1. إرجاع المبلغ للعميل من Tap
        tap_config = getattr(settings, 'TAP_PAYMENT_CONFIG', {})
        test_mode = tap_config.get('TEST_MODE', settings.DEBUG)

        # 🔑 إطلاق المخزون المحجوز (العميل لم يعد يملك المنتج)
        if order.inventory_reserved:
            try:
                self._release_inventory(order)
                self.logger.info(f"Inventory released for refund {refund.id}")
            except Exception as e:
                self.logger.error(f"Failed to release inventory during refund {refund.id}: {e}")

        customer_distribution = refund.distributions.filter(
            recipient_type=RefundDistribution.RecipientType.CUSTOMER
        ).first()

        if not customer_distribution:
            raise ValueError("Customer distribution not found")

        if not test_mode:
            # الإنتاج - Tap Refund API
            charge_id = order.payment_reference
            if not charge_id:
                raise ValueError("No payment reference found for order")

            try:
                tap_result = tap_client.refund_payment(
                    charge_id=charge_id,
                    amount=refund.amount,
                    reason=f'إرجاع طلب {order.order_number or str(order.id)}',
                    metadata={
                        'order_id': str(order.id),
                        'refund_id': str(refund.id),
                    }
                )

                customer_distribution.tap_refund_id = tap_result.get('id', '')
                customer_distribution.status = RefundDistribution.DistributionStatus.PROCESSED
                customer_distribution.processed_at = timezone.now()
                customer_distribution.save()

            except Exception as e:
                self.logger.error(f"Tap refund failed: {e}")
                customer_distribution.status = RefundDistribution.DistributionStatus.FAILED
                customer_distribution.error_message = str(e)
                customer_distribution.save()
                # تحديث حالة الاسترداد
                refund.status = OrderRefund.RefundStatus.FAILED
                refund.save()
                # إطلاق الأموال المحجوزة
                try:
                    self._release_reserved_amounts(refund)
                except Exception as rollback_error:
                    self.logger.error(f"Failed to release reserved amounts after Tap failure: {rollback_error}")
                raise TapRefundFailedError(
                    charge_id=charge_id or '',
                    amount=float(refund.amount),
                    reason=str(e)
                )
        else:
            # Test mode
            customer_distribution.tap_refund_id = f'test_refund_{uuid.uuid4().hex[:8]}'
            customer_distribution.status = RefundDistribution.DistributionStatus.PROCESSED
            customer_distribution.processed_at = timezone.now()
            customer_distribution.save()

        # 2. خصم من رصيد المورد (فقط بعد نجاح Tap refund)
        vendor_distribution = refund.distributions.filter(
            recipient_type=RefundDistribution.RecipientType.VENDOR
        ).first()

        vendor_deducted = False
        if vendor_distribution and vendor_distribution.refund_amount > 0:
            try:
                self._deduct_vendor_balance(
                    vendor_id=str(vendor_distribution.recipient_id),
                    amount=vendor_distribution.refund_amount,
                    check_balance=True  # التحقق من الرصيد
                )
                vendor_distribution.status = RefundDistribution.DistributionStatus.PROCESSED
                vendor_distribution.processed_at = timezone.now()
                vendor_distribution.save()
                vendor_deducted = True
            except InsufficientBalanceError as e:
                self.logger.error(f"Insufficient vendor balance: {e}")
                vendor_distribution.status = RefundDistribution.DistributionStatus.FAILED
                vendor_distribution.error_message = str(e)
                vendor_distribution.save()
                # Rollback: إرجاع Tap refund (إن أمكن)
                # أو رفض الاسترجاع
                raise TapRefundFailedError(
                    charge_id=order.payment_reference or '',
                    amount=float(refund.amount),
                    reason=f"Vendor balance insufficient: {e}"
                )
            except Exception as e:
                self.logger.error(f"Failed to deduct vendor balance: {e}")
                vendor_distribution.status = RefundDistribution.DistributionStatus.FAILED
                vendor_distribution.error_message = str(e)
                vendor_distribution.save()
                raise

        # 3. خصم من رصيد السائق - 🔑 فقط إذا كان EXTERNAL
        driver_distribution = refund.distributions.filter(
            recipient_type=RefundDistribution.RecipientType.DRIVER
        ).first()

        driver_deducted = False
        # 🔑 منطق السائقين: فقط EXTERNAL يخصم منه
        if (driver_distribution and 
            driver_distribution.refund_amount > 0 and
            hasattr(order, 'delivery') and 
            order.delivery and
            order.delivery.driver_type == OrderDelivery.DriverType.EXTERNAL):
            try:
                self._deduct_driver_balance(
                    driver_id=str(driver_distribution.recipient_id),
                    amount=driver_distribution.refund_amount,
                    check_balance=True,  # التحقق من الرصيد
                    driver_type=driver_type  # 🔑 تمرير نوع السائق
                )
                driver_distribution.status = RefundDistribution.DistributionStatus.PROCESSED
                driver_distribution.processed_at = timezone.now()
                driver_distribution.save()
                driver_deducted = True
            except InsufficientBalanceError as e:
                self.logger.error(f"Insufficient driver balance: {e}")
                driver_distribution.status = RefundDistribution.DistributionStatus.FAILED
                driver_distribution.error_message = str(e)
                driver_distribution.save()
                # Rollback: إرجاع المبلغ المحجوز للمورد (إن كان تم خصمه)
                if vendor_deducted:
                    try:
                        self._release_reserved_amounts(refund)
                    except Exception as rollback_error:
                        self.logger.error(f"Failed to rollback vendor balance: {rollback_error}")
                raise TapRefundFailedError(
                    charge_id=order.payment_reference or '',
                    amount=float(refund.amount),
                    reason=f"Driver balance insufficient: {e}"
                )
            except Exception as e:
                self.logger.error(f"Failed to deduct driver balance: {e}")
                driver_distribution.status = RefundDistribution.DistributionStatus.FAILED
                driver_distribution.error_message = str(e)
                driver_distribution.save()
                raise

        # 4. خصم من رصيد المنصة (تسجيل في Ledger)
        platform_distribution = refund.distributions.filter(
            recipient_type=RefundDistribution.RecipientType.PLATFORM
        ).first()

        if platform_distribution and platform_distribution.refund_amount > 0:
            try:
                self._update_ledger(refund, platform_distribution)
                platform_distribution.status = RefundDistribution.DistributionStatus.PROCESSED
                platform_distribution.processed_at = timezone.now()
                platform_distribution.save()
            except Exception as e:
                self.logger.error(f"Failed to update ledger: {e}")
                platform_distribution.status = RefundDistribution.DistributionStatus.FAILED
                platform_distribution.error_message = str(e)
                platform_distribution.save()

        # 5. إطلاق الأموال المحجوزة (تم خصمها بالفعل)
        try:
            self._release_reserved_amounts(refund)
        except Exception as e:
            self.logger.warning(f"Failed to release reserved amounts (may already be deducted): {e}")

        # 5.5. 🔑 إطلاق المخزون المحجوز (العميل لم يعد يملك المنتج)
        try:
            if order.inventory_reserved:
                from apps.orders.services import OrderService
                order_service = OrderService()
                order_service._release_inventory(order)
                self.logger.info(f"Released inventory for order {order.id} after refund")
        except Exception as e:
            self.logger.error(f"Failed to release inventory for order {order.id}: {e}")
            # لا نرفع Exception - المخزون يمكن إطلاقه لاحقاً

        # 6. تحديث حالة الاسترداد
        refund.status = OrderRefund.RefundStatus.COMPLETED
        refund.completed_at = timezone.now()
        refund.save()

        # 7. تحديث حالة الطلب
        if refund.amount >= order.paid_amount:
            order.payment_status = PaymentStatus.REFUNDED
        else:
            order.payment_status = PaymentStatus.PARTIALLY_REFUNDED
        order.save(update_fields=['payment_status'])

        # 8. إرسال إشعار للعميل بنجاح الاسترداد
        try:
            from apps.notifications.tasks import send_notification_task
            send_notification_task.delay(
                recipient_id=order.customer.id,
                title='تم استرداد المبلغ بنجاح',
                body=f'تم استرداد مبلغ {refund.amount} ر.س لطلب #{order.order_number or str(order.id)} بنجاح. سيتم إرجاع المبلغ خلال 3-5 أيام عمل.',
                category='refund_completed',
                priority=2,  # Normal priority
                channels=['websocket', 'push', 'email'],
                data={
                    'refund_id': str(refund.id),
                    'order_id': str(order.id),
                    'order_number': order.order_number or str(order.id),
                    'amount': str(refund.amount),
                },
                action_url=f'/orders/{order.id}/refund/status',
            )
        except Exception as e:
            self.logger.error(f"Failed to send notification to customer: {e}")

        # 9. إرسال إشعار للمورد (إذا كان هناك خصم من رصيده)
        if vendor_distribution and vendor_distribution.status == RefundDistribution.DistributionStatus.PROCESSED:
            try:
                from apps.stores.models import Store
                vendor = Store.objects.get(id=vendor_distribution.recipient_id)
                send_notification_task.delay(
                    recipient_id=vendor.owner.id,
                    title='تم خصم مبلغ من رصيدك',
                    body=f'تم خصم مبلغ {vendor_distribution.refund_amount} ر.س من رصيدك بسبب إرجاع طلب #{order.order_number or str(order.id)}',
                    category='refund_processed',
                    priority=2,
                    channels=['websocket', 'push'],
                    data={
                        'refund_id': str(refund.id),
                        'order_id': str(order.id),
                        'order_number': order.order_number or str(order.id),
                        'deducted_amount': str(vendor_distribution.refund_amount),
                    },
                    action_url=f'/vendor/refunds/{refund.id}',
                )
            except Exception as e:
                self.logger.error(f"Failed to send notification to vendor: {e}")

        self.logger.info(f"Refund processed successfully: {refund.id}")
        return True

    @transaction.atomic
    def process_parent_order_refund(
        self,
        refund: OrderRefund,
        parent_order: Order
    ) -> bool:
        """
        معالجة إرجاع ParentOrder
        
        الخطوات:
        1. الحصول على جميع Child Orders
        2. لكل Child Order:
           - حساب Split Refund
           - خصم من رصيد المورد
        3. خصم من رصيد السائق (إذا كان مشترك)
        4. خصم من رصيد المنصة
        5. إرجاع المبلغ للعميل
        """
        # هذا method يستدعي process_refund() الذي يتعامل مع ParentOrder تلقائياً
        return self.process_refund(refund)

    def _deduct_vendor_balance(
        self,
        vendor_id: str,
        amount: Decimal,
        check_balance: bool = True
    ) -> bool:
        """
        خصم من رصيد المورد
        
        يحاول خصم من available_balance أولاً
        إذا الرصيد غير كافي، يخصم من pending_balance
        إذا الرصيد غير كافي تماماً، يخصم من الرصيد المستقبلي (negative balance)
        
        Args:
            vendor_id: معرف المورد
            amount: المبلغ المراد خصمه
            check_balance: إذا True، يتحقق من الرصيد قبل الخصم (افتراضي: True)
        """
        from apps.finance.models import VendorBalance
        from apps.stores.models import Store

        try:
            vendor = Store.objects.get(id=vendor_id)
        except Store.DoesNotExist:
            raise ValueError(f"Vendor {vendor_id} not found")

        # استخدام hash() لتحويل UUID إلى int بشكل آمن
        owner_id = abs(hash(vendor.owner.id)) if hasattr(vendor, 'owner') and vendor.owner else abs(hash(vendor_id))

        # استخدام select_for_update() لحماية من race conditions
        balance, created = VendorBalance.objects.select_for_update().get_or_create(
            owner_type='vendor',
            owner_id=owner_id,
            defaults={
                'available_balance': Decimal('0.00'),
                'pending_balance': Decimal('0.00'),
                'reserved_balance': Decimal('0.00'),
            }
        )

        # التحقق من الرصيد (إذا طُلب)
        if check_balance:
            total_available = balance.available_balance + balance.pending_balance - balance.reserved_balance
            if total_available < amount:
                # محاولة استخدام المبلغ المحجوز للاسترجاع
                if balance.reserved_balance >= amount:
                    # استخدام المبلغ المحجوز
                    balance.reserved_balance -= amount
                    balance.save(update_fields=['reserved_balance', 'updated_at'])
                    self.logger.info(f"Deducted {amount} from reserved balance for vendor {vendor_id}")
                    return True
                else:
                    # الرصيد غير كافٍ - رفع استثناء
                    raise InsufficientBalanceError(
                        owner_type='vendor',
                        owner_id=vendor_id,
                        required=float(amount),
                        available=float(total_available)
                    )

        # محاولة الخصم من available_balance أولاً
        if balance.available_balance >= amount:
            balance.available_balance -= amount
        elif balance.available_balance + balance.pending_balance >= amount:
            # الخصم من available_balance + pending_balance
            remaining = amount - balance.available_balance
            balance.available_balance = Decimal('0.00')
            balance.pending_balance -= remaining
        else:
            # الرصيد غير كافي، خصم من الرصيد المستقبلي (negative balance)
            total_available = balance.available_balance + balance.pending_balance
            balance.available_balance = Decimal('0.00')
            balance.pending_balance = Decimal('0.00')
            # الرصيد السالب سيظهر في total_earned
            balance.total_earned -= (amount - total_available)

        balance.save(update_fields=['available_balance', 'pending_balance', 'total_earned', 'updated_at'])
        self.logger.info(f"Deducted {amount} from vendor {vendor_id} balance")
        return True

    def _deduct_driver_balance(
        self,
        driver_id: str,
        amount: Decimal,
        check_balance: bool = True,
        driver_type: Optional[str] = None  # 🔑 NEW: نوع السائق
    ) -> bool:
        """
        خصم من رصيد السائق
        
        🔑 منطق السائقين:
        - EXTERNAL: له Store (من نوع LOGISTICS) - يُعامل كـ vendor
        - INTERNAL: موظف عند المورد - لا يخصم منه
        
        Args:
            driver_id: معرف السائق (User.id)
            amount: المبلغ المراد خصمه
            check_balance: إذا True، يتحقق من الرصيد قبل الخصم (افتراضي: True)
            driver_type: نوع السائق (INTERNAL/EXTERNAL)
        """
        from apps.finance.models import VendorBalance
        from apps.users.models import User
        from apps.stores.models import Store, StoreType

        # 🔑 منطق السائقين: EXTERNAL له Store
        if driver_type == OrderDelivery.DriverType.EXTERNAL:
            try:
                driver = User.objects.get(id=driver_id)
                # البحث عن Store للسائق (من نوع LOGISTICS)
                driver_store = Store.objects.filter(
                    owner=driver,
                    store_type=StoreType.LOGISTICS
                ).first()
                
                if driver_store:
                    # استخدام Store كـ vendor
                    owner_id = abs(hash(driver_store.owner.id)) if hasattr(driver_store, 'owner') and driver_store.owner else abs(hash(str(driver_store.id)))
                    balance, created = VendorBalance.objects.select_for_update().get_or_create(
                        owner_type='vendor',  # 🔑 vendor وليس driver
                        owner_id=owner_id,
                        defaults={
                            'available_balance': Decimal('0.00'),
                            'pending_balance': Decimal('0.00'),
                            'reserved_balance': Decimal('0.00'),
                        }
                    )
                else:
                    # إذا لم يوجد Store، استخدام User (للتوافق مع البيانات القديمة)
                    self.logger.warning(f"Driver {driver_id} (EXTERNAL) has no Store - using User balance")
                    owner_id = abs(hash(driver.id))
                    balance, created = VendorBalance.objects.select_for_update().get_or_create(
                        owner_type='driver',  # fallback
                        owner_id=owner_id,
                        defaults={
                            'available_balance': Decimal('0.00'),
                            'pending_balance': Decimal('0.00'),
                            'reserved_balance': Decimal('0.00'),
                        }
                    )
            except User.DoesNotExist:
                raise ValueError(f"Driver {driver_id} not found")
        else:
            # INTERNAL - لا يخصم منه
            raise ValueError(f"Cannot deduct from INTERNAL driver {driver_id} - money belongs to vendor")

        # التحقق من الرصيد (إذا طُلب)
        if check_balance:
            total_available = balance.available_balance + balance.pending_balance - balance.reserved_balance
            if total_available < amount:
                # محاولة استخدام المبلغ المحجوز للاسترجاع
                if balance.reserved_balance >= amount:
                    # استخدام المبلغ المحجوز
                    balance.reserved_balance -= amount
                    balance.save(update_fields=['reserved_balance', 'updated_at'])
                    self.logger.info(f"Deducted {amount} from reserved balance for driver {driver_id}")
                    return True
                else:
                    # الرصيد غير كافٍ - رفع استثناء
                    raise InsufficientBalanceError(
                        owner_type='driver',
                        owner_id=driver_id,
                        required=float(amount),
                        available=float(total_available)
                    )

        # نفس منطق _deduct_vendor_balance
        if balance.available_balance >= amount:
            balance.available_balance -= amount
        elif balance.available_balance + balance.pending_balance >= amount:
            remaining = amount - balance.available_balance
            balance.available_balance = Decimal('0.00')
            balance.pending_balance -= remaining
        else:
            total_available = balance.available_balance + balance.pending_balance
            balance.available_balance = Decimal('0.00')
            balance.pending_balance = Decimal('0.00')
            balance.total_earned -= (amount - total_available)

        balance.save(update_fields=['available_balance', 'pending_balance', 'total_earned', 'updated_at'])
        self.logger.info(f"Deducted {amount} from driver {driver_id} balance")
        return True

    def _update_ledger(
        self,
        refund: OrderRefund,
        platform_distribution: RefundDistribution
    ) -> bool:
        """
        تحديث السجل المالي لإرجاع عمولة المنصة
        """
        from apps.finance.services import ledger_service

        # تسجيل خصم عمولة المنصة
        ledger_service.record_transaction(
            transaction_type='refund',
            amount=platform_distribution.refund_amount,
            currency='SAR',
            debit_account='platform_revenue',
            credit_account='cash',
            reference_type='refund',
            reference_id=str(refund.id),
            metadata={
                'refund_id': str(refund.id),
                'order_id': str(refund.order.id),
                'distribution_id': str(platform_distribution.id),
            }
        )

        self.logger.info(f"Ledger updated for refund {refund.id}")
        return True


# =============================================
# Singletons
# =============================================

order_service = OrderService()
delivery_service = DeliveryService()
split_refund_service = SplitRefundService()
