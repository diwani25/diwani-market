"""
اختبارات نظام Split Refund
==========================

يختبر:
- SplitRefundService (حساب التوزيع، طلب الإرجاع، الموافقة، الرفض، المعالجة)
- RefundDistribution Model
- RefundApproval Model
- API Endpoints (Customer, Vendor, Admin)
- Integration مع OrderService و Webhooks
"""

import pytest
from decimal import Decimal
from django.utils import timezone
from datetime import timedelta

from apps.orders.models import (
    Order, OrderItem, OrderRefund, RefundDistribution, RefundApproval
)
from apps.orders.services import split_refund_service
from apps.stores.models import Store
from apps.products.models import Product
from apps.users.models import User
from apps.finance.models import VendorBalance


@pytest.mark.django_db
class TestSplitRefundCalculation:
    """اختبارات حساب Split Refund"""

    def test_calculate_split_refund_simple_order(self, order_with_vendor):
        """اختبار حساب Split Refund لطلب بسيط"""
        order = order_with_vendor
        order.vendor_commission = Decimal('50.00')
        order.driver_commission = Decimal('20.00')
        order.platform_commission = Decimal('30.00')
        order.total_amount = Decimal('1000.00')
        order.save()

        refund_amount = Decimal('500.00')
        split = split_refund_service.calculate_split_refund(order, refund_amount)

        assert split['customer_refund'] == Decimal('500.00')
        assert split['vendor_refund'] == Decimal('250.00')  # 50% من 500
        assert split['driver_refund'] == Decimal('100.00')  # 20% من 500
        assert split['platform_refund'] == Decimal('150.00')  # 30% من 500

    def test_calculate_split_refund_partial(self, order_with_vendor):
        """اختبار حساب Split Refund جزئي"""
        order = order_with_vendor
        order.vendor_commission = Decimal('100.00')
        order.driver_commission = Decimal('50.00')
        order.platform_commission = Decimal('50.00')
        order.total_amount = Decimal('1000.00')
        order.save()

        refund_amount = Decimal('200.00')  # 20% من الطلب
        split = split_refund_service.calculate_split_refund(order, refund_amount)

        # يجب أن تكون النسب متناسبة
        total_original = order.vendor_commission + order.driver_commission + order.platform_commission
        assert split['vendor_refund'] == (order.vendor_commission / total_original) * refund_amount
        assert split['customer_refund'] == refund_amount

    def test_calculate_split_refund_parent_order(self, parent_order_with_children):
        """اختبار حساب Split Refund لـ ParentOrder"""
        parent_order = parent_order_with_children
        refund_amount = Decimal('1000.00')

        split = split_refund_service.calculate_split_refund(parent_order, refund_amount)

        # يجب أن يحسب لكل Child Order
        assert 'customer_refund' in split
        assert split['customer_refund'] == refund_amount


@pytest.mark.django_db
class TestRefundRequest:
    """اختبارات طلب الإرجاع"""

    def test_request_refund_simple_order(self, order_with_vendor, customer_user):
        """اختبار طلب إرجاع لطلب بسيط"""
        order = order_with_vendor
        order.payment_status = Order.PaymentStatus.PAID
        order.save()

        refund = split_refund_service.request_refund(
            order=order,
            customer=customer_user,
            refund_amount=Decimal('500.00'),
            reason=OrderRefund.RefundReason.DEFECTIVE,
            reason_details='منتج معيب'
        )

        assert refund.status == OrderRefund.RefundStatus.REQUESTED
        assert refund.amount == Decimal('500.00')
        assert refund.order == order
        assert refund.requested_by == customer_user

        # التحقق من RefundDistribution
        distributions = refund.distributions.all()
        assert distributions.count() >= 1  # على الأقل للعميل

        # التحقق من RefundApproval (إذا كان يتطلب موافقة)
        if refund.requires_vendor_approval:
            approvals = refund.approvals.all()
            assert approvals.count() == 1
            assert approvals.first().status == RefundApproval.ApprovalStatus.PENDING

    def test_request_refund_parent_order(self, parent_order_with_children, customer_user):
        """اختبار طلب إرجاع لـ ParentOrder"""
        parent_order = parent_order_with_children
        parent_order.payment_status = Order.PaymentStatus.PAID
        parent_order.save()

        refund = split_refund_service.request_refund(
            order=parent_order,
            customer=customer_user,
            refund_amount=Decimal('1000.00'),
            reason=OrderRefund.RefundReason.DAMAGED
        )

        assert refund.status == OrderRefund.RefundStatus.REQUESTED

        # يجب أن يكون هناك RefundApproval لكل Child Order
        child_orders = parent_order.children.all()
        approvals = refund.approvals.all()
        assert approvals.count() == child_orders.count()

    def test_request_refund_invalid_amount(self, order_with_vendor, customer_user):
        """اختبار طلب إرجاع بمبلغ غير صحيح"""
        order = order_with_vendor
        order.total_amount = Decimal('1000.00')
        order.save()

        with pytest.raises(ValueError):
            split_refund_service.request_refund(
                order=order,
                customer=customer_user,
                refund_amount=Decimal('2000.00'),  # أكثر من المبلغ الإجمالي
                reason=OrderRefund.RefundReason.DEFECTIVE
            )

    def test_request_refund_unpaid_order(self, order_with_vendor, customer_user):
        """اختبار طلب إرجاع لطلب غير مدفوع"""
        order = order_with_vendor
        order.payment_status = Order.PaymentStatus.PENDING
        order.save()

        with pytest.raises(ValueError):
            split_refund_service.request_refund(
                order=order,
                customer=customer_user,
                refund_amount=Decimal('500.00'),
                reason=OrderRefund.RefundReason.DEFECTIVE
            )


@pytest.mark.django_db
class TestRefundApproval:
    """اختبارات موافقة المورد على الإرجاع"""

    def test_approve_refund_simple_order(self, order_with_vendor, vendor_user):
        """اختبار موافقة المورد على إرجاع طلب بسيط"""
        order = order_with_vendor
        order.payment_status = Order.PaymentStatus.PAID
        order.save()

        # إنشاء طلب إرجاع
        refund = split_refund_service.request_refund(
            order=order,
            customer=order.customer,
            refund_amount=Decimal('500.00'),
            reason=OrderRefund.RefundReason.DEFECTIVE
        )

        # موافقة المورد
        result = split_refund_service.approve_refund(
            refund=refund,
            vendor=order.vendor,
            notes='موافق على الإرجاع'
        )

        assert result is True

        # التحقق من تحديث RefundApproval
        approval = refund.approvals.first()
        assert approval.status == RefundApproval.ApprovalStatus.APPROVED
        assert approval.response_notes == 'موافق على الإرجاع'

        # يجب أن يبدأ معالجة الإرجاع (إذا لم يتطلب موافقات أخرى)
        refund.refresh_from_db()
        # قد يكون في حالة PROCESSING أو COMPLETED حسب التنفيذ

    def test_approve_refund_parent_order(self, parent_order_with_children, vendor_user):
        """اختبار موافقة المورد على إرجاع ParentOrder"""
        parent_order = parent_order_with_children
        parent_order.payment_status = Order.PaymentStatus.PAID
        parent_order.save()

        # إنشاء طلب إرجاع
        refund = split_refund_service.request_refund(
            order=parent_order,
            customer=parent_order.customer,
            refund_amount=Decimal('1000.00'),
            reason=OrderRefund.RefundReason.DAMAGED
        )

        # موافقة مورد واحد فقط
        child_order = parent_order.children.first()
        result = split_refund_service.approve_refund(
            refund=refund,
            vendor=child_order.vendor,
            order=child_order
        )

        assert result is True

        # يجب أن يبقى في حالة REQUESTED حتى توافق جميع الموردين
        refund.refresh_from_db()
        assert refund.status == OrderRefund.RefundStatus.REQUESTED

    def test_reject_refund(self, order_with_vendor, vendor_user):
        """اختبار رفض المورد لطلب الإرجاع"""
        order = order_with_vendor
        order.payment_status = Order.PaymentStatus.PAID
        order.save()

        # إنشاء طلب إرجاع
        refund = split_refund_service.request_refund(
            order=order,
            customer=order.customer,
            refund_amount=Decimal('500.00'),
            reason=OrderRefund.RefundReason.DEFECTIVE
        )

        # رفض المورد
        result = split_refund_service.reject_refund(
            refund=refund,
            vendor=order.vendor,
            reason='المنتج سليم'
        )

        assert result is True

        # التحقق من تحديث الحالة
        refund.refresh_from_db()
        assert refund.status == OrderRefund.RefundStatus.REJECTED
        assert refund.rejection_reason == 'المنتج سليم'

        approval = refund.approvals.first()
        assert approval.status == RefundApproval.ApprovalStatus.REJECTED


@pytest.mark.django_db
class TestRefundProcessing:
    """اختبارات معالجة الإرجاع"""

    def test_process_refund_simple_order(self, order_with_vendor, customer_user):
        """اختبار معالجة إرجاع طلب بسيط"""
        order = order_with_vendor
        order.payment_status = Order.PaymentStatus.PAID
        order.vendor_commission = Decimal('100.00')
        order.driver_commission = Decimal('50.00')
        order.platform_commission = Decimal('50.00')
        order.total_amount = Decimal('1000.00')
        order.save()

        # إنشاء طلب إرجاع
        refund = split_refund_service.request_refund(
            order=order,
            customer=customer_user,
            refund_amount=Decimal('500.00'),
            reason=OrderRefund.RefundReason.DEFECTIVE
        )

        # معالجة الإرجاع (تخطي الموافقة للاختبار)
        refund.requires_vendor_approval = False
        refund.save()

        result = split_refund_service.process_refund(refund)

        assert result is True

        # التحقق من تحديث الحالة
        refund.refresh_from_db()
        assert refund.status == OrderRefund.RefundStatus.COMPLETED
        assert refund.completed_at is not None

        # التحقق من RefundDistribution
        distributions = refund.distributions.all()
        customer_dist = distributions.filter(
            recipient_type=RefundDistribution.RecipientType.CUSTOMER
        ).first()
        assert customer_dist.status == RefundDistribution.DistributionStatus.PROCESSED

    def test_process_refund_deducts_vendor_balance(self, order_with_vendor, customer_user):
        """اختبار خصم مبلغ من رصيد المورد"""
        order = order_with_vendor
        order.payment_status = Order.PaymentStatus.PAID
        order.vendor_commission = Decimal('100.00')
        order.total_amount = Decimal('1000.00')
        order.save()

        # إنشاء رصيد للمورد
        vendor_balance, _ = VendorBalance.objects.get_or_create(
            owner_id=order.vendor.owner.id,
            defaults={
                'available_balance': Decimal('500.00'),
                'pending_balance': Decimal('0.00'),
            }
        )

        # إنشاء طلب إرجاع
        refund = split_refund_service.request_refund(
            order=order,
            customer=customer_user,
            refund_amount=Decimal('500.00'),
            reason=OrderRefund.RefundReason.DEFECTIVE
        )

        refund.requires_vendor_approval = False
        refund.save()

        # معالجة الإرجاع
        split_refund_service.process_refund(refund)

        # التحقق من خصم الرصيد
        vendor_balance.refresh_from_db()
        # يجب أن يكون الرصيد قد قل (حسب منطق الخصم)
        assert vendor_balance.available_balance < Decimal('500.00')


@pytest.mark.django_db
class TestRefundDistribution:
    """اختبارات RefundDistribution Model"""

    def test_refund_distribution_creation(self, order_refund):
        """اختبار إنشاء RefundDistribution"""
        refund = order_refund

        distribution = RefundDistribution.objects.create(
            refund=refund,
            recipient_type=RefundDistribution.RecipientType.CUSTOMER,
            recipient_id=refund.order.customer.id,
            original_amount=Decimal('1000.00'),
            refund_amount=Decimal('500.00'),
            status=RefundDistribution.DistributionStatus.PENDING
        )

        assert distribution.refund == refund
        assert distribution.recipient_type == RefundDistribution.RecipientType.CUSTOMER
        assert distribution.refund_amount == Decimal('500.00')

    def test_refund_distribution_status_transitions(self, order_refund):
        """اختبار انتقالات حالة RefundDistribution"""
        refund = order_refund

        distribution = RefundDistribution.objects.create(
            refund=refund,
            recipient_type=RefundDistribution.RecipientType.VENDOR,
            original_amount=Decimal('100.00'),
            refund_amount=Decimal('50.00'),
            status=RefundDistribution.DistributionStatus.PENDING
        )

        # تحديث إلى PROCESSED
        distribution.status = RefundDistribution.DistributionStatus.PROCESSED
        distribution.processed_at = timezone.now()
        distribution.save()

        assert distribution.status == RefundDistribution.DistributionStatus.PROCESSED
        assert distribution.processed_at is not None


@pytest.mark.django_db
class TestRefundApprovalModel:
    """اختبارات RefundApproval Model"""

    def test_refund_approval_creation(self, order_refund, order_with_vendor):
        """اختبار إنشاء RefundApproval"""
        refund = order_refund
        order = order_with_vendor

        approval = RefundApproval.objects.create(
            refund=refund,
            order=order,
            vendor=order.vendor,
            status=RefundApproval.ApprovalStatus.PENDING
        )

        assert approval.refund == refund
        assert approval.order == order
        assert approval.vendor == order.vendor
        assert approval.status == RefundApproval.ApprovalStatus.PENDING
        assert approval.expires_at is not None  # يجب أن يكون تلقائياً

    def test_refund_approval_expiry(self, order_refund, order_with_vendor):
        """اختبار انتهاء صلاحية RefundApproval"""
        refund = order_refund
        order = order_with_vendor

        approval = RefundApproval.objects.create(
            refund=refund,
            order=order,
            vendor=order.vendor,
            status=RefundApproval.ApprovalStatus.PENDING
        )

        # التحقق من expiry_at
        assert approval.expires_at is not None
        assert approval.expires_at > timezone.now()

        # التحقق من is_expired
        assert approval.is_expired is False

        # محاكاة انتهاء الصلاحية
        approval.expires_at = timezone.now() - timedelta(days=1)
        approval.save()

        assert approval.is_expired is True


@pytest.mark.django_db
class TestRefundAPIEndpoints:
    """اختبارات API Endpoints"""

    def test_customer_request_refund_endpoint(self, api_client, customer_user, order_with_vendor):
        """اختبار endpoint طلب إرجاع للعميل"""
        order = order_with_vendor
        order.payment_status = Order.PaymentStatus.PAID
        order.save()

        api_client.force_authenticate(user=customer_user)

        response = api_client.post(
            f'/api/orders/{order.id}/refund/request',
            {
                'amount': '500.00',
                'reason': 'defective',
                'reason_details': 'منتج معيب'
            }
        )

        assert response.status_code == 200
        assert 'id' in response.data
        assert response.data['amount'] == '500.00'

    def test_vendor_list_pending_refunds(self, api_client, vendor_user, order_refund):
        """اختبار endpoint قائمة طلبات الإرجاع المعلقة للمورد"""
        refund = order_refund
        vendor = refund.order.vendor

        api_client.force_authenticate(user=vendor.owner)

        response = api_client.get('/api/vendor/refunds/pending')

        assert response.status_code == 200
        assert isinstance(response.data, list)

    def test_vendor_approve_refund(self, api_client, vendor_user, order_refund):
        """اختبار endpoint موافقة المورد على الإرجاع"""
        refund = order_refund
        vendor = refund.order.vendor

        # إنشاء RefundApproval
        RefundApproval.objects.create(
            refund=refund,
            order=refund.order,
            vendor=vendor,
            status=RefundApproval.ApprovalStatus.PENDING
        )

        api_client.force_authenticate(user=vendor.owner)

        response = api_client.post(
            f'/api/vendor/refunds/{refund.id}/approve',
            {
                'notes': 'موافق'
            }
        )

        assert response.status_code == 200

    def test_admin_force_approve_refund(self, api_client, admin_user, order_refund):
        """اختبار endpoint إجبار الموافقة من Admin"""
        refund = order_refund

        api_client.force_authenticate(user=admin_user)

        response = api_client.post(
            f'/api/admin/refunds/{refund.id}/force-approve'
        )

        assert response.status_code == 200


# =============================================
# Fixtures
# =============================================

@pytest.fixture
def order_with_vendor(db):
    """إنشاء طلب مع مورد"""
    customer = User.objects.create_user(
        username='customer_test',
        email='customer@test.com',
        phone_number='+966501234567'
    )

    vendor_owner = User.objects.create_user(
        username='vendor_owner_test',
        email='vendor@test.com',
        phone_number='+966501234568'
    )

    vendor = Store.objects.create(
        name='Test Store',
        owner=vendor_owner,
        is_verified=True
    )

    order = Order.objects.create(
        customer=customer,
        vendor=vendor,
        status=Order.OrderStatus.CONFIRMED,
        payment_status=Order.PaymentStatus.PAID,
        total_amount=Decimal('1000.00'),
        vendor_commission=Decimal('100.00'),
        driver_commission=Decimal('50.00'),
        platform_commission=Decimal('50.00')
    )

    return order


@pytest.fixture
def parent_order_with_children(db):
    """إنشاء ParentOrder مع Child Orders"""
    customer = User.objects.create_user(
        username='customer_parent',
        email='customer_parent@test.com',
        phone_number='+966501234569'
    )

    parent_order = Order.objects.create(
        customer=customer,
        status=Order.OrderStatus.CONFIRMED,
        payment_status=Order.PaymentStatus.PAID,
        total_amount=Decimal('2000.00'),
        is_parent=True
    )

    # إنشاء Child Orders
    for i in range(2):
        vendor_owner = User.objects.create_user(
            username=f'vendor_{i}',
            email=f'vendor_{i}@test.com',
            phone_number=f'+96650123457{i}'
        )

        vendor = Store.objects.create(
            name=f'Store {i}',
            owner=vendor_owner,
            is_verified=True
        )

        Order.objects.create(
            customer=customer,
            vendor=vendor,
            parent_order=parent_order,
            status=Order.OrderStatus.CONFIRMED,
            payment_status=Order.PaymentStatus.PAID,
            total_amount=Decimal('1000.00')
        )

    return parent_order


@pytest.fixture
def order_refund(db, order_with_vendor):
    """إنشاء OrderRefund"""
    order = order_with_vendor
    order.payment_status = Order.PaymentStatus.PAID
    order.save()

    refund = OrderRefund.objects.create(
        order=order,
        amount=Decimal('500.00'),
        status=OrderRefund.RefundStatus.REQUESTED,
        reason=OrderRefund.RefundReason.DEFECTIVE,
        requested_by=order.customer
    )

    return refund


@pytest.fixture
def customer_user(db):
    """إنشاء مستخدم عميل"""
    return User.objects.create_user(
        username='test_customer',
        email='test_customer@test.com',
        phone_number='+966501234570'
    )


@pytest.fixture
def vendor_user(db):
    """إنشاء مستخدم مورد"""
    return User.objects.create_user(
        username='test_vendor',
        email='test_vendor@test.com',
        phone_number='+966501234571'
    )


@pytest.fixture
def admin_user(db):
    """إنشاء مستخدم admin"""
    user = User.objects.create_user(
        username='test_admin',
        email='test_admin@test.com',
        phone_number='+966501234572'
    )
    user.is_staff = True
    user.is_superuser = True
    user.save()
    return user

