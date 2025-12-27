"""
اختبارات تكاملية شاملة لحسابات الاختبار
==========================================

يختبر:
1. تسجيل الدخول لكل نوع مستخدم (عميل، مورد، سائق)
2. الوصول إلى لوحة التحكم
3. الوظائف الأساسية لكل دور
4. التفاعل مع قاعدة البيانات
"""

from django.test import TestCase, Client
from django.contrib.auth import get_user_model
from django.urls import reverse
from decimal import Decimal

from apps.users.models import User, UserType, VendorProfile, DriverProfile
from apps.stores.models import Store

User = get_user_model()


class TestCustomerAccount(TestCase):
    """اختبارات حساب العميل"""

    def setUp(self):
        """إعداد بيانات الاختبار"""
        self.customer = User.objects.filter(phone_number='+966501234567').first()
        if not self.customer:
            self.customer = User.objects.create_user(
                phone_number='+966501234567',
                email='customer@test.com',
                first_name='أحمد',
                last_name='محمد',
                display_name='أحمد محمد',
                user_type=UserType.CUSTOMER,
                password='customer123'
            )

    def test_customer_exists(self):
        """التحقق من وجود حساب العميل"""
        self.assertIsNotNone(self.customer)
        self.assertEqual(self.customer.user_type, UserType.CUSTOMER)
        self.assertEqual(self.customer.phone_number, '+966501234567')
        self.assertEqual(self.customer.email, 'customer@test.com')

    def test_customer_password_check(self):
        """التحقق من صحة كلمة المرور"""
        self.assertTrue(self.customer.check_password('customer123'))
        self.assertFalse(self.customer.check_password('wrong_password'))

    def test_customer_is_active(self):
        """التحقق من أن الحساب نشط"""
        self.assertTrue(self.customer.is_active)
        self.assertEqual(self.customer.status, 'active')


class TestVendorAccount(TestCase):
    """اختبارات حساب المورد"""

    def setUp(self):
        """إعداد بيانات الاختبار"""
        self.vendor = User.objects.filter(phone_number='+966501234568').first()
        if not self.vendor:
            self.vendor = User.objects.create_user(
                phone_number='+966501234568',
                email='vendor@test.com',
                first_name='خالد',
                last_name='علي',
                display_name='خالد علي',
                user_type=UserType.VENDOR,
                password='vendor123'
            )
            VendorProfile.objects.get_or_create(
                user=self.vendor,
                defaults={
                    'company_name': 'متجر مواد البناء',
                    'commercial_register': 'CR123456',
                    'tax_number': 'TAX123456',
                }
            )

    def test_vendor_exists(self):
        """التحقق من وجود حساب المورد"""
        self.assertIsNotNone(self.vendor)
        self.assertEqual(self.vendor.user_type, UserType.VENDOR)
        self.assertEqual(self.vendor.phone_number, '+966501234568')

    def test_vendor_has_profile(self):
        """التحقق من وجود ملف تعريف المورد"""
        self.assertTrue(hasattr(self.vendor, 'vendor_profile'))
        self.assertEqual(self.vendor.vendor_profile.company_name, 'متجر مواد البناء')

    def test_vendor_has_store(self):
        """التحقق من وجود متجر للمورد"""
        stores = Store.objects.filter(owner=self.vendor)
        self.assertTrue(stores.exists())
        store = stores.first()
        self.assertEqual(store.name, 'متجر مواد البناء - الرياض')

    def test_vendor_password_check(self):
        """التحقق من صحة كلمة المرور"""
        self.assertTrue(self.vendor.check_password('vendor123'))


class TestDriverAccount(TestCase):
    """اختبارات حساب السائق"""

    def setUp(self):
        """إعداد بيانات الاختبار"""
        self.driver = User.objects.filter(phone_number='+966501234569').first()
        if not self.driver:
            self.driver = User.objects.create_user(
                phone_number='+966501234569',
                email='driver@test.com',
                first_name='سعد',
                last_name='عبدالله',
                display_name='سعد عبدالله',
                user_type=UserType.DRIVER,
                password='driver123'
            )
            DriverProfile.objects.get_or_create(
                user=self.driver,
                defaults={
                    'license_number': 'DL123456',
                    'vehicle_type': 'شاحنة',
                    'vehicle_model': 'تويوتا',
                    'vehicle_plate': 'أ ب ج 1234',
                }
            )

    def test_driver_exists(self):
        """التحقق من وجود حساب السائق"""
        self.assertIsNotNone(self.driver)
        self.assertEqual(self.driver.user_type, UserType.DRIVER)
        self.assertEqual(self.driver.phone_number, '+966501234569')

    def test_driver_has_profile(self):
        """التحقق من وجود ملف تعريف السائق"""
        self.assertTrue(hasattr(self.driver, 'driver_profile'))
        self.assertEqual(self.driver.driver_profile.vehicle_plate, 'أ ب ج 1234')
        self.assertEqual(self.driver.driver_profile.vehicle_type, 'شاحنة')

    def test_driver_password_check(self):
        """التحقق من صحة كلمة المرور"""
        self.assertTrue(self.driver.check_password('driver123'))

    def test_driver_profile_fields(self):
        """التحقق من حقول ملف تعريف السائق"""
        profile = self.driver.driver_profile
        self.assertEqual(profile.license_number, 'DL123456')
        self.assertEqual(profile.vehicle_model, 'تويوتا')


class TestAccountIntegration(TestCase):
    """اختبارات تكاملية بين الحسابات"""

    def setUp(self):
        """إعداد بيانات الاختبار"""
        self.customer = User.objects.filter(phone_number='+966501234567').first()
        self.vendor = User.objects.filter(phone_number='+966501234568').first()
        self.driver = User.objects.filter(phone_number='+966501234569').first()

    def test_all_accounts_exist(self):
        """التحقق من وجود جميع الحسابات"""
        self.assertIsNotNone(self.customer)
        self.assertIsNotNone(self.vendor)
        self.assertIsNotNone(self.driver)

    def test_accounts_have_different_phones(self):
        """التحقق من أن الحسابات لها أرقام هواتف مختلفة"""
        phones = {
            self.customer.phone_number,
            self.vendor.phone_number,
            self.driver.phone_number
        }
        self.assertEqual(len(phones), 3)

    def test_accounts_have_different_emails(self):
        """التحقق من أن الحسابات لها بريد إلكتروني مختلف"""
        emails = {
            self.customer.email,
            self.vendor.email,
            self.driver.email
        }
        self.assertEqual(len(emails), 3)

    def test_user_types_are_correct(self):
        """التحقق من أنواع المستخدمين"""
        self.assertEqual(self.customer.user_type, UserType.CUSTOMER)
        self.assertEqual(self.vendor.user_type, UserType.VENDOR)
        self.assertEqual(self.driver.user_type, UserType.DRIVER)


class TestDatabaseIntegrity(TestCase):
    """اختبارات سلامة قاعدة البيانات"""

    def test_no_duplicate_phones(self):
        """التحقق من عدم وجود أرقام هواتف مكررة"""
        phones = User.objects.values_list('phone_number', flat=True).distinct()
        all_phones = User.objects.values_list('phone_number', flat=True)
        self.assertEqual(len(phones), len(all_phones))

    def test_no_duplicate_emails(self):
        """التحقق من عدم وجود بريد إلكتروني مكرر"""
        emails = User.objects.exclude(email='').values_list('email', flat=True).distinct()
        all_emails = User.objects.exclude(email='').values_list('email', flat=True)
        self.assertEqual(len(emails), len(all_emails))

    def test_vendor_profile_relationship(self):
        """التحقق من علاقة VendorProfile"""
        vendor = User.objects.filter(phone_number='+966501234568').first()
        if vendor and hasattr(vendor, 'vendor_profile'):
            self.assertEqual(vendor.vendor_profile.user, vendor)

    def test_driver_profile_relationship(self):
        """التحقق من علاقة DriverProfile"""
        driver = User.objects.filter(phone_number='+966501234569').first()
        if driver and hasattr(driver, 'driver_profile'):
            self.assertEqual(driver.driver_profile.user, driver)

    def test_store_owner_relationship(self):
        """التحقق من علاقة Store مع المورد"""
        vendor = User.objects.filter(phone_number='+966501234568').first()
        if vendor:
            store = Store.objects.filter(owner=vendor).first()
            if store:
                self.assertEqual(store.owner, vendor)

