"""
أمر Django لاختبار حسابات الاختبار
===================================

يختبر جميع حسابات الاختبار ويطبع تقريراً مفصلاً
"""

from django.core.management.base import BaseCommand
from apps.users.models import User, UserType, VendorProfile, DriverProfile
from apps.stores.models import Store


class Command(BaseCommand):
    help = 'اختبار حسابات الاختبار والتحقق من سلامة قاعدة البيانات'

    def handle(self, *args, **options):
        self.stdout.write(self.style.SUCCESS('\n' + '='*60))
        self.stdout.write(self.style.SUCCESS('اختبار شامل لحسابات الاختبار'))
        self.stdout.write(self.style.SUCCESS('='*60 + '\n'))
        
        results = []
        
        results.append(("العميل", self.test_customer()))
        results.append(("المورد", self.test_vendor()))
        results.append(("السائق", self.test_driver()))
        results.append(("سلامة قاعدة البيانات", self.test_database_integrity()))
        
        self.stdout.write(self.style.SUCCESS('\n' + '='*60))
        self.stdout.write(self.style.SUCCESS('ملخص النتائج'))
        self.stdout.write(self.style.SUCCESS('='*60))
        
        for name, result in results:
            if result:
                self.stdout.write(self.style.SUCCESS(f"✅ {name}: نجح"))
            else:
                self.stdout.write(self.style.ERROR(f"❌ {name}: فشل"))
        
        all_passed = all(r[1] for r in results)
        
        self.stdout.write(self.style.SUCCESS('\n' + '='*60))
        if all_passed:
            self.stdout.write(self.style.SUCCESS('✅ جميع الاختبارات نجحت!'))
        else:
            self.stdout.write(self.style.ERROR('❌ بعض الاختبارات فشلت!'))
        self.stdout.write(self.style.SUCCESS('='*60 + '\n'))

    def test_customer(self):
        """اختبار حساب العميل"""
        self.stdout.write('\n' + '-'*60)
        self.stdout.write('اختبار حساب العميل')
        self.stdout.write('-'*60)
        
        customer = User.objects.filter(phone_number='+966501234567').first()
        
        if not customer:
            self.stdout.write(self.style.ERROR('❌ حساب العميل غير موجود!'))
            return False
        
        self.stdout.write(self.style.SUCCESS(f'✅ حساب العميل موجود: {customer.get_full_name()}'))
        self.stdout.write(f'   - رقم الهاتف: {customer.phone_number}')
        self.stdout.write(f'   - البريد: {customer.email}')
        self.stdout.write(f'   - النوع: {customer.user_type}')
        self.stdout.write(f'   - نشط: {customer.is_active}')
        
        password_check = customer.check_password('customer123')
        if password_check:
            self.stdout.write(self.style.SUCCESS(f'   - كلمة المرور: ✅ صحيحة'))
        else:
            self.stdout.write(self.style.ERROR(f'   - كلمة المرور: ❌ غير صحيحة'))
            return False
        
        return True

    def test_vendor(self):
        """اختبار حساب المورد"""
        self.stdout.write('\n' + '-'*60)
        self.stdout.write('اختبار حساب المورد')
        self.stdout.write('-'*60)
        
        vendor = User.objects.filter(phone_number='+966501234568').first()
        
        if not vendor:
            self.stdout.write(self.style.ERROR('❌ حساب المورد غير موجود!'))
            return False
        
        self.stdout.write(self.style.SUCCESS(f'✅ حساب المورد موجود: {vendor.get_full_name()}'))
        self.stdout.write(f'   - رقم الهاتف: {vendor.phone_number}')
        self.stdout.write(f'   - البريد: {vendor.email}')
        self.stdout.write(f'   - النوع: {vendor.user_type}')
        self.stdout.write(f'   - نشط: {vendor.is_active}')
        
        password_check = vendor.check_password('vendor123')
        if password_check:
            self.stdout.write(self.style.SUCCESS(f'   - كلمة المرور: ✅ صحيحة'))
        else:
            self.stdout.write(self.style.ERROR(f'   - كلمة المرور: ❌ غير صحيحة'))
            return False
        
        # اختبار VendorProfile
        if hasattr(vendor, 'vendor_profile'):
            profile = vendor.vendor_profile
            self.stdout.write(self.style.SUCCESS('✅ ملف تعريف المورد موجود'))
            self.stdout.write(f'   - اسم الشركة: {profile.company_name}')
            self.stdout.write(f'   - السجل التجاري: {profile.commercial_register}')
        else:
            self.stdout.write(self.style.WARNING('⚠️  ملف تعريف المورد غير موجود'))
        
        # اختبار Store
        stores = Store.objects.filter(owner=vendor)
        if stores.exists():
            store = stores.first()
            self.stdout.write(self.style.SUCCESS(f'✅ المتجر موجود: {store.name}'))
            self.stdout.write(f'   - الحالة: {store.status}')
            self.stdout.write(f'   - العنوان: {store.address}')
        else:
            self.stdout.write(self.style.WARNING('⚠️  المتجر غير موجود'))
        
        return True

    def test_driver(self):
        """اختبار حساب السائق"""
        self.stdout.write('\n' + '-'*60)
        self.stdout.write('اختبار حساب السائق')
        self.stdout.write('-'*60)
        
        driver = User.objects.filter(phone_number='+966501234569').first()
        
        if not driver:
            self.stdout.write(self.style.ERROR('❌ حساب السائق غير موجود!'))
            return False
        
        self.stdout.write(self.style.SUCCESS(f'✅ حساب السائق موجود: {driver.get_full_name()}'))
        self.stdout.write(f'   - رقم الهاتف: {driver.phone_number}')
        self.stdout.write(f'   - البريد: {driver.email}')
        self.stdout.write(f'   - النوع: {driver.user_type}')
        self.stdout.write(f'   - نشط: {driver.is_active}')
        
        password_check = driver.check_password('driver123')
        if password_check:
            self.stdout.write(self.style.SUCCESS(f'   - كلمة المرور: ✅ صحيحة'))
        else:
            self.stdout.write(self.style.ERROR(f'   - كلمة المرور: ❌ غير صحيحة'))
            return False
        
        # اختبار DriverProfile
        if hasattr(driver, 'driver_profile'):
            profile = driver.driver_profile
            self.stdout.write(self.style.SUCCESS('✅ ملف تعريف السائق موجود'))
            self.stdout.write(f'   - رقم الرخصة: {profile.license_number}')
            self.stdout.write(f'   - نوع المركبة: {profile.vehicle_type}')
            self.stdout.write(f'   - موديل المركبة: {profile.vehicle_model}')
            self.stdout.write(f'   - رقم اللوحة: {profile.vehicle_plate}')
            self.stdout.write(f'   - متاح: {profile.is_available}')
            self.stdout.write(f'   - متصل: {profile.is_online}')
        else:
            self.stdout.write(self.style.WARNING('⚠️  ملف تعريف السائق غير موجود'))
        
        return True

    def test_database_integrity(self):
        """اختبار سلامة قاعدة البيانات"""
        self.stdout.write('\n' + '-'*60)
        self.stdout.write('اختبار سلامة قاعدة البيانات')
        self.stdout.write('-'*60)
        
        # اختبار عدم تكرار أرقام الهواتف
        all_phones = list(User.objects.values_list('phone_number', flat=True))
        unique_phones = list(set(all_phones))
        
        if len(all_phones) == len(unique_phones):
            self.stdout.write(self.style.SUCCESS('✅ لا توجد أرقام هواتف مكررة'))
        else:
            self.stdout.write(self.style.ERROR(f'❌ يوجد {len(all_phones) - len(unique_phones)} رقم هاتف مكرر!'))
            duplicates = [p for p in all_phones if all_phones.count(p) > 1]
            self.stdout.write(f'   الأرقام المكررة: {set(duplicates)}')
        
        # اختبار عدم تكرار البريد الإلكتروني
        all_emails = list(User.objects.exclude(email='').values_list('email', flat=True))
        unique_emails = list(set(all_emails))
        
        if len(all_emails) == len(unique_emails):
            self.stdout.write(self.style.SUCCESS('✅ لا توجد بريد إلكتروني مكرر'))
        else:
            self.stdout.write(self.style.ERROR(f'❌ يوجد {len(all_emails) - len(unique_emails)} بريد إلكتروني مكرر!'))
            duplicates = [e for e in all_emails if all_emails.count(e) > 1]
            self.stdout.write(f'   البريد المكرر: {set(duplicates)}')
        
        # إحصائيات
        self.stdout.write(f'\n📊 إحصائيات:')
        self.stdout.write(f'   - إجمالي المستخدمين: {User.objects.count()}')
        self.stdout.write(f'   - العملاء: {User.objects.filter(user_type=UserType.CUSTOMER).count()}')
        self.stdout.write(f'   - الموردين: {User.objects.filter(user_type=UserType.VENDOR).count()}')
        self.stdout.write(f'   - السائقين: {User.objects.filter(user_type=UserType.DRIVER).count()}')
        self.stdout.write(f'   - المتاجر: {Store.objects.count()}')
        self.stdout.write(f'   - ملفات تعريف الموردين: {VendorProfile.objects.count()}')
        self.stdout.write(f'   - ملفات تعريف السائقين: {DriverProfile.objects.count()}')
        
        return True



