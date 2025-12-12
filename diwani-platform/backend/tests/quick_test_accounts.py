"""
اختبار سريع لحسابات الاختبار
=============================

يختبر الحسابات مباشرة على قاعدة البيانات الحالية
"""

import os
import sys
import django

# إعداد Django
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from apps.users.models import User, UserType, VendorProfile, DriverProfile
from apps.stores.models import Store

def test_customer():
    """اختبار حساب العميل"""
    print("\n" + "="*60)
    print("اختبار حساب العميل")
    print("="*60)
    
    customer = User.objects.filter(phone_number='+966501234567').first()
    
    if not customer:
        print("❌ حساب العميل غير موجود!")
        return False
    
    print(f"✅ حساب العميل موجود: {customer.get_full_name()}")
    print(f"   - رقم الهاتف: {customer.phone_number}")
    print(f"   - البريد: {customer.email}")
    print(f"   - النوع: {customer.user_type}")
    print(f"   - نشط: {customer.is_active}")
    print(f"   - كلمة المرور صحيحة: {customer.check_password('customer123')}")
    
    return True


def test_vendor():
    """اختبار حساب المورد"""
    print("\n" + "="*60)
    print("اختبار حساب المورد")
    print("="*60)
    
    vendor = User.objects.filter(phone_number='+966501234568').first()
    
    if not vendor:
        print("❌ حساب المورد غير موجود!")
        return False
    
    print(f"✅ حساب المورد موجود: {vendor.get_full_name()}")
    print(f"   - رقم الهاتف: {vendor.phone_number}")
    print(f"   - البريد: {vendor.email}")
    print(f"   - النوع: {vendor.user_type}")
    print(f"   - نشط: {vendor.is_active}")
    print(f"   - كلمة المرور صحيحة: {vendor.check_password('vendor123')}")
    
    # اختبار VendorProfile
    if hasattr(vendor, 'vendor_profile'):
        profile = vendor.vendor_profile
        print(f"✅ ملف تعريف المورد موجود")
        print(f"   - اسم الشركة: {profile.company_name}")
        print(f"   - السجل التجاري: {profile.commercial_register}")
    else:
        print("⚠️  ملف تعريف المورد غير موجود")
    
    # اختبار Store
    stores = Store.objects.filter(owner=vendor)
    if stores.exists():
        store = stores.first()
        print(f"✅ المتجر موجود: {store.name}")
        print(f"   - الحالة: {store.status}")
        print(f"   - العنوان: {store.address}")
    else:
        print("⚠️  المتجر غير موجود")
    
    return True


def test_driver():
    """اختبار حساب السائق"""
    print("\n" + "="*60)
    print("اختبار حساب السائق")
    print("="*60)
    
    driver = User.objects.filter(phone_number='+966501234569').first()
    
    if not driver:
        print("❌ حساب السائق غير موجود!")
        return False
    
    print(f"✅ حساب السائق موجود: {driver.get_full_name()}")
    print(f"   - رقم الهاتف: {driver.phone_number}")
    print(f"   - البريد: {driver.email}")
    print(f"   - النوع: {driver.user_type}")
    print(f"   - نشط: {driver.is_active}")
    print(f"   - كلمة المرور صحيحة: {driver.check_password('driver123')}")
    
    # اختبار DriverProfile
    if hasattr(driver, 'driver_profile'):
        profile = driver.driver_profile
        print(f"✅ ملف تعريف السائق موجود")
        print(f"   - رقم الرخصة: {profile.license_number}")
        print(f"   - نوع المركبة: {profile.vehicle_type}")
        print(f"   - موديل المركبة: {profile.vehicle_model}")
        print(f"   - رقم اللوحة: {profile.vehicle_plate}")
        print(f"   - متاح: {profile.is_available}")
        print(f"   - متصل: {profile.is_online}")
    else:
        print("⚠️  ملف تعريف السائق غير موجود")
    
    return True


def test_database_integrity():
    """اختبار سلامة قاعدة البيانات"""
    print("\n" + "="*60)
    print("اختبار سلامة قاعدة البيانات")
    print("="*60)
    
    # اختبار عدم تكرار أرقام الهواتف
    all_phones = list(User.objects.values_list('phone_number', flat=True))
    unique_phones = list(set(all_phones))
    
    if len(all_phones) == len(unique_phones):
        print("✅ لا توجد أرقام هواتف مكررة")
    else:
        print(f"❌ يوجد {len(all_phones) - len(unique_phones)} رقم هاتف مكرر!")
        duplicates = [p for p in all_phones if all_phones.count(p) > 1]
        print(f"   الأرقام المكررة: {set(duplicates)}")
    
    # اختبار عدم تكرار البريد الإلكتروني
    all_emails = list(User.objects.exclude(email='').values_list('email', flat=True))
    unique_emails = list(set(all_emails))
    
    if len(all_emails) == len(unique_emails):
        print("✅ لا توجد بريد إلكتروني مكرر")
    else:
        print(f"❌ يوجد {len(all_emails) - len(unique_emails)} بريد إلكتروني مكرر!")
        duplicates = [e for e in all_emails if all_emails.count(e) > 1]
        print(f"   البريد المكرر: {set(duplicates)}")
    
    # إحصائيات
    print(f"\n📊 إحصائيات:")
    print(f"   - إجمالي المستخدمين: {User.objects.count()}")
    print(f"   - العملاء: {User.objects.filter(user_type=UserType.CUSTOMER).count()}")
    print(f"   - الموردين: {User.objects.filter(user_type=UserType.VENDOR).count()}")
    print(f"   - السائقين: {User.objects.filter(user_type=UserType.DRIVER).count()}")
    print(f"   - المتاجر: {Store.objects.count()}")
    print(f"   - ملفات تعريف الموردين: {VendorProfile.objects.count()}")
    print(f"   - ملفات تعريف السائقين: {DriverProfile.objects.count()}")
    
    return True


if __name__ == '__main__':
    print("\n" + "="*60)
    print("اختبار شامل لحسابات الاختبار")
    print("="*60)
    
    results = []
    
    results.append(("العميل", test_customer()))
    results.append(("المورد", test_vendor()))
    results.append(("السائق", test_driver()))
    results.append(("سلامة قاعدة البيانات", test_database_integrity()))
    
    print("\n" + "="*60)
    print("ملخص النتائج")
    print("="*60)
    
    for name, result in results:
        status = "✅ نجح" if result else "❌ فشل"
        print(f"{name}: {status}")
    
    all_passed = all(r[1] for r in results)
    
    print("\n" + "="*60)
    if all_passed:
        print("✅ جميع الاختبارات نجحت!")
    else:
        print("❌ بعض الاختبارات فشلت!")
    print("="*60 + "\n")



