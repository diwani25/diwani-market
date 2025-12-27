"""
إشارات النظام المالي
====================

التسجيل التلقائي للمعاملات المالية
"""

import logging
from decimal import Decimal
from typing import Any, Dict
from typing import Optional  # Explicit import to avoid issues

from django.db.models.signals import post_save, pre_save
from django.dispatch import receiver, Signal
from django.utils import timezone

logger = logging.getLogger(__name__)


# =============================================
# إشارات مخصصة
# =============================================

# عند إتمام الدفع
payment_completed = Signal()

# عند تأكيد الطلب
order_confirmed = Signal()

# عند اكتمال التوصيل
delivery_completed = Signal()

# عند طلب استرجاع
refund_requested = Signal()


# =============================================
# معالجات الإشارات
# =============================================

@receiver(payment_completed)
def handle_payment_completed(sender, **kwargs):
    """
    معالجة إتمام الدفع

    يُسجل المعاملة في:
    1. جدول Transaction
    2. السجل المالي (Ledger)
    """
    from .models import Transaction, LedgerEntry
    from .services import ledger_service, commission_service

    order = kwargs.get('order')
    payment_data = kwargs.get('payment_data', {})

    if not order:
        logger.warning("Payment completed signal received without order")
        return

    try:
        # إنشاء سجل المعاملة
        transaction = Transaction.objects.create(
            order=order,
            amount=order.total_amount,
            currency='SAR',
            status='completed',
            payment_method=payment_data.get('method', 'card'),
            tap_charge_id=payment_data.get('tap_charge_id'),
            tap_transaction_id=payment_data.get('tap_transaction_id'),
            metadata=payment_data,
        )

        # حساب التوزيعات - 🔑 مع مراعاة نوع السائق
        driver_id = None
        driver_type = None
        if hasattr(order, 'delivery') and order.delivery:
            driver_id = str(order.delivery.driver_id) if order.delivery.driver_id else None
            driver_type = order.delivery.driver_type
        
        split = commission_service.calculate_split(
            order_amount=order.items_total,
            delivery_amount=order.delivery_total or Decimal('0'),
            vendor_id=str(order.vendor_id),
            driver_id=driver_id,
            driver_type=driver_type,  # 🔑 NEW: تمرير نوع السائق
        )

        # تسجيل في السجل المالي
        # 1. استلام المبلغ من العميل
        ledger_service.record_transaction(
            transaction_type='payment_received',
            amount=order.total_amount,
            currency='SAR',
            debit_account='cash',
            credit_account='customer_payments',
            reference_type='order',
            reference_id=str(order.id),
            metadata={
                'transaction_id': str(transaction.id),
                'tap_charge_id': payment_data.get('tap_charge_id'),
            }
        )

        # 2. عمولة المنصة من التاجر
        ledger_service.record_transaction(
            transaction_type='commission',
            amount=split['vendor_commission'],
            currency='SAR',
            debit_account='vendor_payable',
            credit_account='platform_revenue',
            reference_type='order',
            reference_id=str(order.id),
            metadata={
                'vendor_id': str(order.vendor_id),
                'commission_rate': float(split['vendor_commission'] / order.items_total * 100) if order.items_total else 0,
            }
        )

        # 3. تسجيل مستحقات التاجر
        ledger_service.record_transaction(
            transaction_type='vendor_earning',
            amount=split['vendor_payout'],
            currency='SAR',
            debit_account='customer_payments',
            credit_account='vendor_payable',
            reference_type='order',
            reference_id=str(order.id),
            metadata={
                'vendor_id': str(order.vendor_id),
            }
        )

        # 4. عمولة ومستحقات السائق (إن وجد) - 🔑 فقط إذا كان EXTERNAL
        from apps.orders.models import OrderDelivery
        
        driver_type = None
        driver_id = None
        if hasattr(order, 'delivery') and order.delivery:
            driver_type = order.delivery.driver_type
            driver_id = order.delivery.driver_id
        
        # 🔑 منطق السائقين: فقط EXTERNAL يحصل على driver_payout
        if (split['driver_payout'] > 0 and 
            driver_type == OrderDelivery.DriverType.EXTERNAL):
            ledger_service.record_transaction(
                transaction_type='commission',
                amount=split['driver_commission'],
                currency='SAR',
                debit_account='driver_payable',
                credit_account='platform_revenue',
                reference_type='order',
                reference_id=str(order.id),
                metadata={
                    'driver_id': str(driver_id),
                }
            )

            ledger_service.record_transaction(
                transaction_type='driver_earning',
                amount=split['driver_payout'],
                currency='SAR',
                debit_account='customer_payments',
                credit_account='driver_payable',
                reference_type='order',
                reference_id=str(order.id),
                metadata={
                    'driver_id': str(driver_id),
                }
            )

        # تحديث أرصدة البائعين
        _update_vendor_balance(order.vendor_id, split['vendor_payout'])

        # 🔑 منطق السائقين: فقط EXTERNAL يتم تحديث رصيده
        if (driver_id and 
            driver_type == OrderDelivery.DriverType.EXTERNAL and
            split['driver_payout'] > 0):
            _update_driver_balance(driver_id, split['driver_payout'], driver_type)  # 🔑 تمرير driver_type
        # إذا كان INTERNAL: لا نحدث رصيد السائق (المال للمورد)

        logger.info(f"Payment completed processed for order {order.id}")

    except Exception as e:
        logger.error(f"Error processing payment completed: {e}")
        raise


@receiver(order_confirmed)
def handle_order_confirmed(sender, **kwargs):
    """
    معالجة تأكيد الطلب

    إنشاء الفاتورة وإرسالها لبرنامج المحاسبة
    """
    from .models import Invoice
    from .services import invoice_service
    from .tasks import sync_invoice_to_accounting

    order = kwargs.get('order')

    if not order:
        return

    try:
        # إنشاء بيانات الفاتورة
        invoice_data = invoice_service.create_invoice(
            order_id=str(order.id),
            customer_info={
                'id': str(order.customer_id),
                'name': order.customer.name,
                'vat_number': getattr(order.customer, 'vat_number', None),
                'phone': order.customer.phone,
                'address': order.delivery_address,
            },
            vendor_info={
                'id': str(order.vendor_id),
                'name': order.vendor.name,
                'vat_number': order.vendor.vat_number,
                'cr_number': order.vendor.cr_number,
                'address': order.vendor.address,
            },
            line_items=[
                {
                    'name': item.product_name,
                    'quantity': item.quantity,
                    'price': float(item.unit_price),
                }
                for item in order.items.all()
            ],
            delivery_info={
                'amount': float(order.delivery_total or 0),
                'description': 'رسوم التوصيل',
            } if order.delivery_total else None
        )

        # حفظ الفاتورة
        invoice = Invoice.objects.create(
            order=order,
            invoice_number=invoice_data['invoice_number'],
            invoice_date=timezone.now(),
            vendor_name=invoice_data['vendor']['name'],
            vendor_vat=invoice_data['vendor']['vat_number'],
            vendor_cr=invoice_data['vendor']['cr_number'],
            customer_name=invoice_data['customer']['name'],
            customer_vat=invoice_data['customer'].get('vat_number'),
            customer_phone=invoice_data['customer']['phone'],
            line_items=invoice_data['line_items'],
            subtotal=invoice_data['subtotal'],
            delivery_total=invoice_data['delivery_total'],
            tax_rate=invoice_data['tax_rate'],
            tax_amount=invoice_data['tax_amount'],
            total=invoice_data['total'],
        )

        # إرسال لبرنامج المحاسبة (async)
        sync_invoice_to_accounting.delay(str(invoice.id))

        logger.info(f"Invoice created for order {order.id}: {invoice.invoice_number}")

    except Exception as e:
        logger.error(f"Error creating invoice: {e}")
        # لا نريد إيقاف الطلب بسبب خطأ في الفاتورة
        # سيتم إعادة المحاولة لاحقاً


@receiver(delivery_completed)
def handle_delivery_completed(sender, **kwargs):
    """
    معالجة اكتمال التوصيل

    تحديث حالة المعاملة وإرسال الإيصال
    """
    from .models import Transaction

    order = kwargs.get('order')
    delivery_data = kwargs.get('delivery_data', {})

    if not order:
        return

    try:
        # تحديث المعاملة
        Transaction.objects.filter(
            order=order,
            status='completed'
        ).update(
            delivery_confirmed_at=timezone.now(),
            metadata__delivery=delivery_data,
        )

        # يمكن إرسال إيصال للعميل هنا
        logger.info(f"Delivery completed for order {order.id}")

    except Exception as e:
        logger.error(f"Error processing delivery completed: {e}")


@receiver(refund_requested)
def handle_refund_requested(sender, **kwargs):
    """
    معالجة طلب الاسترجاع (Legacy Signal)
    
    ملاحظة: هذا Signal محفوظ للتوافق مع الكود القديم.
    SplitRefundService يتعامل مع الاسترداد بشكل كامل الآن.
    """
    from apps.orders.services import split_refund_service
    from apps.orders.models import OrderRefund
    
    order = kwargs.get('order')
    refund_amount = kwargs.get('amount')
    reason = kwargs.get('reason', '')
    user = kwargs.get('user')

    if not order or not refund_amount:
        return

    try:
        # البحث عن آخر طلب استرداد للطلب
        refund = OrderRefund.objects.filter(
            order=order,
            status=OrderRefund.RefundStatus.REQUESTED
        ).order_by('-requested_at').first()
        
        if refund:
            # إذا كان موجوداً، معالجة مباشرة (إذا لم يتطلب موافقة)
            if not refund.requires_vendor_approval:
                split_refund_service.process_refund(refund)
            logger.info(f"Refund request signal handled for order {order.id}")
        else:
            logger.warning(f"No refund found for order {order.id} in signal handler")

    except Exception as e:
        logger.error(f"Error processing refund signal: {e}")
        # لا نرفع Exception لتجنب كسر النظام


# =============================================
# وظائف مساعدة
# =============================================

def _update_vendor_balance(vendor_id: str, amount: Decimal):
    """تحديث رصيد التاجر"""
    from .models import VendorBalance
    from apps.stores.models import Store

    try:
        vendor = Store.objects.get(id=vendor_id)
        # استخدام hash() لتحويل UUID إلى int بشكل آمن
        owner_id = abs(hash(vendor.owner.id)) if hasattr(vendor, 'owner') and vendor.owner else abs(hash(vendor_id))
    except Store.DoesNotExist:
        # إذا لم يتم العثور على المتجر، استخدام hash مباشرة
        owner_id = abs(hash(vendor_id))

    # استخدام select_for_update() لحماية من race conditions
    balance, created = VendorBalance.objects.select_for_update().get_or_create(
        owner_type='vendor',
        owner_id=owner_id,
        defaults={'available_balance': Decimal('0'), 'pending_balance': Decimal('0')}
    )

    # المبلغ يذهب للرصيد المعلق أولاً
    # سيتحول لمتاح بعد فترة الانتظار أو التأكيد
    balance.pending_balance += amount
    balance.save(update_fields=['pending_balance', 'updated_at'])


def _update_driver_balance(driver_id: str, amount: Decimal, driver_type: Optional[str] = None):
    """
    تحديث رصيد السائق
    
    🔑 منطق السائقين:
    - EXTERNAL: له Store (من نوع LOGISTICS) - يُعامل كـ vendor
    - INTERNAL: موظف عند المورد - لا يُحدث رصيده
    """
    from .models import VendorBalance
    from apps.users.models import User
    from apps.stores.models import Store, StoreType
    from apps.orders.models import OrderDelivery

    # 🔑 منطق السائقين: فقط EXTERNAL يُحدث رصيده
    if driver_type == OrderDelivery.DriverType.INTERNAL:
        # INTERNAL - لا يُحدث رصيده (المال للمورد)
        return

    try:
        driver = User.objects.get(id=driver_id)
        
        # 🔑 البحث عن Store للسائق (من نوع LOGISTICS)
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
                defaults={'available_balance': Decimal('0'), 'pending_balance': Decimal('0')}
            )
        else:
            # إذا لم يوجد Store، استخدام User (للتوافق مع البيانات القديمة)
            logger.warning(f"Driver {driver_id} (EXTERNAL) has no Store - using User balance")
            owner_id = abs(hash(driver.id))
            balance, created = VendorBalance.objects.select_for_update().get_or_create(
                owner_type='driver',  # fallback
                owner_id=owner_id,
                defaults={'available_balance': Decimal('0'), 'pending_balance': Decimal('0')}
            )
    except User.DoesNotExist:
        # إذا لم يتم العثور على السائق، استخدام hash مباشرة
        owner_id = abs(hash(driver_id))
        balance, created = VendorBalance.objects.select_for_update().get_or_create(
            owner_type='driver',  # fallback
            owner_id=owner_id,
            defaults={'available_balance': Decimal('0'), 'pending_balance': Decimal('0')}
        )

    balance.pending_balance += amount
    balance.save(update_fields=['pending_balance', 'updated_at'])


def connect_order_signals():
    """
    ربط الإشارات بنماذج الطلبات

    يُستدعى من apps.py
    """
    try:
        from apps.orders.models import Order

        @receiver(post_save, sender=Order)
        def order_saved_handler(sender, instance, created, **kwargs):
            """معالجة حفظ الطلب"""
            if not created:
                # تحديث حالة الطلب
                if instance.status == 'confirmed' and not hasattr(instance, '_confirmed_signal_sent'):
                    instance._confirmed_signal_sent = True
                    order_confirmed.send(sender=sender, order=instance)

                elif instance.status == 'delivered' and not hasattr(instance, '_delivered_signal_sent'):
                    instance._delivered_signal_sent = True
                    delivery_completed.send(sender=sender, order=instance)

        logger.info("Order signals connected successfully")

    except ImportError:
        logger.warning("Orders app not found, signals not connected")
