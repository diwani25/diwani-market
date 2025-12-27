"""
أمر Django لإنشاء حسابات اختبار
================================

ينشئ حسابات اختبار لكل نوع مستخدم:
- عميل (Customer)
- مورد (Vendor) مع متجر
- سائق (Driver) مع ملف تعريف

ملاحظة: إذا كانت الحسابات موجودة مسبقاً، سيتم تحديثها.
"""

from django.core.management.base import BaseCommand
from django.contrib.gis.geos import Point
from django.utils import timezone
from datetime import date, timedelta
from decimal import Decimal

from apps.users.models import User, UserType, UserStatus, VendorProfile, DriverProfile, VerificationStatus as UserVerificationStatus
from apps.stores.models import Store, StoreType, StoreStatus, VerificationStatus as StoreVerificationStatus


def normalize_phone(phone: str) -> str:
    """تطبيع رقم الهاتف (مثل OTP Service)"""
    phone = phone.strip()
    if phone.startswith('+966'):
        return phone
    elif phone.startswith('05'):
        return '+966' + phone[1:]
    elif phone.startswith('5'):
        return '+966' + phone
    return phone


class Command(BaseCommand):
    help = 'إنشاء حسابات اختبار (عميل، مورد، سائق)'

    def handle(self, *args, **options):
        self.stdout.write(self.style.SUCCESS('بدء إنشاء/تحديث حسابات الاختبار...'))
        
        # إنشاء حساب عميل
        customer = self._create_customer()
        
        # إنشاء حساب مورد
        vendor = self._create_vendor()
        
        # إنشاء حساب سائق
        driver = self._create_driver()
        
        self.stdout.write(self.style.SUCCESS('\n✅ تم إنشاء/تحديث حسابات الاختبار بنجاح!'))
        self.stdout.write(self.style.SUCCESS('\n📋 معلومات الحسابات:'))
        self.stdout.write(self.style.SUCCESS(f'\n👤 العميل:'))
        self.stdout.write(self.style.SUCCESS(f'   رقم الهاتف: {customer.phone_number}'))
        self.stdout.write(self.style.SUCCESS(f'   البريد: {customer.email}'))
        self.stdout.write(self.style.SUCCESS(f'   الاسم: {customer.get_full_name()}'))
        self.stdout.write(self.style.SUCCESS(f'   كلمة المرور: customer123'))
        
        self.stdout.write(self.style.SUCCESS(f'\n🏪 المورد:'))
        self.stdout.write(self.style.SUCCESS(f'   رقم الهاتف: {vendor.phone_number}'))
        self.stdout.write(self.style.SUCCESS(f'   البريد: {vendor.email}'))
        self.stdout.write(self.style.SUCCESS(f'   الاسم: {vendor.get_full_name()}'))
        store = Store.objects.filter(owner=vendor).first()
        if store:
            self.stdout.write(self.style.SUCCESS(f'   المتجر: {store.name}'))
        self.stdout.write(self.style.SUCCESS(f'   كلمة المرور: vendor123'))
        
        self.stdout.write(self.style.SUCCESS(f'\n🚚 السائق:'))
        self.stdout.write(self.style.SUCCESS(f'   رقم الهاتف: {driver.phone_number}'))
        self.stdout.write(self.style.SUCCESS(f'   البريد: {driver.email}'))
        self.stdout.write(self.style.SUCCESS(f'   الاسم: {driver.get_full_name()}'))
        if hasattr(driver, 'driver_profile'):
            self.stdout.write(self.style.SUCCESS(f'   رقم اللوحة: {driver.driver_profile.vehicle_plate}'))
        self.stdout.write(self.style.SUCCESS(f'   كلمة المرور: driver123'))

    def _create_customer(self):
        """إنشاء أو تحديث حساب عميل"""
        phone_number = '0501234567'
        email = 'customer@test.com'
        normalized_phone = normalize_phone(phone_number)
        
        user = User.objects.filter(phone_number=normalized_phone).first()
        
        if user:
            # تحديث الحساب الموجود
            user.email = email
            user.first_name = 'أحمد'
            user.last_name = 'محمد'
            user.display_name = 'أحمد محمد'
            user.user_type = UserType.CUSTOMER
            user.status = UserStatus.ACTIVE
            user.phone_verified = True
            user.email_verified = True
            user.is_verified = True
            user.set_password('customer123')
            user.save()
            self.stdout.write(self.style.WARNING(f'  ⚠ حساب العميل موجود - تم تحديثه: {user.get_full_name()}'))
        else:
            # إنشاء حساب جديد
            user = User.objects.create(
                phone_number=normalized_phone,
                email=email,
                first_name='أحمد',
                last_name='محمد',
                display_name='أحمد محمد',
                user_type=UserType.CUSTOMER,
                status=UserStatus.ACTIVE,
                phone_verified=True,
                email_verified=True,
                is_verified=True,
            )
            user.set_password('customer123')
            user.save()
            self.stdout.write(self.style.SUCCESS(f'  ✓ تم إنشاء حساب العميل: {user.get_full_name()}'))
        
        return user

    def _create_vendor(self):
        """إنشاء أو تحديث حساب مورد مع متجر"""
        phone_number = '0501234568'
        email = 'vendor@test.com'
        normalized_phone = normalize_phone(phone_number)
        
        user = User.objects.filter(phone_number=normalized_phone).first()
        
        if user:
            # تحديث الحساب الموجود
            user.email = email
            user.first_name = 'خالد'
            user.last_name = 'علي'
            user.display_name = 'خالد علي'
            user.user_type = UserType.VENDOR
            user.status = UserStatus.ACTIVE
            user.phone_verified = True
            user.email_verified = True
            user.is_verified = True
            user.set_password('vendor123')
            user.save()
            self.stdout.write(self.style.WARNING(f'  ⚠ حساب المورد موجود - تم تحديثه: {user.get_full_name()}'))
        else:
            # إنشاء حساب جديد
            user = User.objects.create(
                phone_number=normalized_phone,
                email=email,
                first_name='خالد',
                last_name='علي',
                display_name='خالد علي',
                user_type=UserType.VENDOR,
                status=UserStatus.ACTIVE,
                phone_verified=True,
                email_verified=True,
                is_verified=True,
            )
            user.set_password('vendor123')
            user.save()
            self.stdout.write(self.style.SUCCESS(f'  ✓ تم إنشاء حساب المورد: {user.get_full_name()}'))
        
        # إنشاء أو تحديث VendorProfile
        vendor_profile, _ = VendorProfile.objects.get_or_create(
            user=user,
            defaults={
                'company_name': 'متجر مواد البناء',
                'commercial_register': 'CR123456',
                'tax_number': 'TAX123456',
                'verification_status': UserVerificationStatus.VERIFIED,
            }
        )
        if not _:
            vendor_profile.company_name = 'متجر مواد البناء'
            vendor_profile.commercial_register = 'CR123456'
            vendor_profile.tax_number = 'TAX123456'
            vendor_profile.verification_status = UserVerificationStatus.VERIFIED
            vendor_profile.save()
        
        # إنشاء أو تحديث Store
        store = Store.objects.filter(owner=user).first()
        
        if store:
            # تحديث المتجر الموجود
            store.store_type = StoreType.SUPPLIER
            store.name = 'متجر مواد البناء - الرياض'
            store.name_en = 'Building Materials Store - Riyadh'
            store.slug = 'building-materials-riyadh'
            store.short_description = 'متجر متخصص في مواد البناء والتشييد'
            store.description = 'نوفر جميع مواد البناء والتشييد بجودة عالية وأسعار منافسة'
            store.status = StoreStatus.ACTIVE
            store.verification_status = StoreVerificationStatus.VERIFIED
            store.phone = normalized_phone
            store.email = email
            store.address = 'الرياض، حي العليا'
            store.city = 'الرياض'
            store.district = 'العليا'
            store.location = Point(46.6753, 24.7136, srid=4326)
            store.rating = 4.5
            store.reviews_count = 25
            store.total_sales = Decimal('150000.00')
            store.orders_count = 45
            store.save()
            self.stdout.write(self.style.WARNING(f'  ⚠ المتجر موجود - تم تحديثه: {store.name}'))
        else:
            # إنشاء متجر جديد
            store = Store.objects.create(
                owner=user,
                store_type=StoreType.SUPPLIER,
                name='متجر مواد البناء - الرياض',
                name_en='Building Materials Store - Riyadh',
                slug='building-materials-riyadh',
                short_description='متجر متخصص في مواد البناء والتشييد',
                description='نوفر جميع مواد البناء والتشييد بجودة عالية وأسعار منافسة',
                status=StoreStatus.ACTIVE,
                verification_status=StoreVerificationStatus.VERIFIED,
                phone=normalized_phone,
                email=email,
                address='الرياض، حي العليا',
                city='الرياض',
                district='العليا',
                location=Point(46.6753, 24.7136, srid=4326),
                rating=4.5,
                reviews_count=25,
                total_sales=Decimal('150000.00'),
                orders_count=45,
            )
            self.stdout.write(self.style.SUCCESS(f'  ✓ تم إنشاء المتجر: {store.name}'))
        
        return user

    def _create_driver(self):
        """إنشاء أو تحديث حساب سائق مع ملف تعريف"""
        phone_number = '0501234569'
        email = 'driver@test.com'
        normalized_phone = normalize_phone(phone_number)
        
        user = User.objects.filter(phone_number=normalized_phone).first()
        
        if user:
            # تحديث الحساب الموجود
            user.email = email
            user.first_name = 'سعد'
            user.last_name = 'عبدالله'
            user.display_name = 'سعد عبدالله'
            user.user_type = UserType.DRIVER
            user.status = UserStatus.ACTIVE
            user.phone_verified = True
            user.email_verified = True
            user.is_verified = True
            user.set_password('driver123')
            user.save()
            self.stdout.write(self.style.WARNING(f'  ⚠ حساب السائق موجود - تم تحديثه: {user.get_full_name()}'))
        else:
            # إنشاء حساب جديد
            user = User.objects.create(
                phone_number=normalized_phone,
                email=email,
                first_name='سعد',
                last_name='عبدالله',
                display_name='سعد عبدالله',
                user_type=UserType.DRIVER,
                status=UserStatus.ACTIVE,
                phone_verified=True,
                email_verified=True,
                is_verified=True,
            )
            user.set_password('driver123')
            user.save()
            self.stdout.write(self.style.SUCCESS(f'  ✓ تم إنشاء حساب السائق: {user.get_full_name()}'))
        
        # إنشاء أو تحديث DriverProfile
        driver_profile = DriverProfile.objects.filter(user=user).first()
        
        if driver_profile:
            # تحديث ملف التعريف الموجود
            driver_profile.license_number = 'DL123456'
            driver_profile.license_expiry = date.today() + timedelta(days=365)
            driver_profile.vehicle_type = 'شاحنة'
            driver_profile.vehicle_model = 'تويوتا'
            driver_profile.vehicle_year = 2020
            driver_profile.vehicle_plate = 'أ ب ج 1234'
            driver_profile.vehicle_color = 'أبيض'
            driver_profile.verification_status = UserVerificationStatus.VERIFIED
            driver_profile.background_check_passed = True
            driver_profile.is_online = True
            driver_profile.is_available = True
            driver_profile.current_location = Point(46.6753, 24.7136, srid=4326)
            driver_profile.last_location_update = timezone.now()
            driver_profile.max_distance_km = 50
            driver_profile.total_deliveries = 120
            driver_profile.total_earnings = Decimal('25000.00')
            driver_profile.acceptance_rate = Decimal('95.5')
            driver_profile.completion_rate = Decimal('98.2')
            driver_profile.save()
            self.stdout.write(self.style.WARNING(f'  ⚠ ملف تعريف السائق موجود - تم تحديثه'))
        else:
            # إنشاء ملف تعريف جديد
            driver_profile = DriverProfile.objects.create(
                user=user,
                license_number='DL123456',
                license_expiry=date.today() + timedelta(days=365),
                vehicle_type='شاحنة',
                vehicle_model='تويوتا',
                vehicle_year=2020,
                vehicle_plate='أ ب ج 1234',
                vehicle_color='أبيض',
                verification_status=UserVerificationStatus.VERIFIED,
                background_check_passed=True,
                is_online=True,
                is_available=True,
                current_location=Point(46.6753, 24.7136, srid=4326),
                last_location_update=timezone.now(),
                max_distance_km=50,
                total_deliveries=120,
                total_earnings=Decimal('25000.00'),
                acceptance_rate=Decimal('95.5'),
                completion_rate=Decimal('98.2'),
            )
            self.stdout.write(self.style.SUCCESS(f'  ✓ تم إنشاء ملف تعريف السائق'))
        
        return user
