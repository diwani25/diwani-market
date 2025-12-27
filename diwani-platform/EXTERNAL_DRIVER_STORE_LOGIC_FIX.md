# إصلاح منطق السائقين الطرف الثالث - External Driver Store Logic Fix
## تاريخ التطبيق: 2025-12-11

---

## 🎯 **التوضيح المهم من المستخدم**

**المستخدم أوضح:**
> "السائق الطرف الثالث هو مثله مثل المورد او تاجر يسجل في خانة المعدات والنقليات ويتم تعامل معه مثل المورد"

**المعنى:**
- السائق EXTERNAL هو في الواقع **تاجر/مورد** يسجل في قسم **المعدات والنقليات** (StoreType.LOGISTICS)
- يجب أن يكون له **Store** مثل المورد تماماً
- يجب أن يُعامل كـ **vendor** في جميع العمليات المالية
- يجب استخدام **Store.tap_account_id** بدلاً من `driver_profile.tap_account_id`
- يجب استخدام **owner_type='vendor'** بدلاً من `owner_type='driver'`

---

## ✅ **التعديلات المطبقة**

### 1️⃣ **تعديل `_deduct_driver_balance`**

**الملف:** `apps/orders/services.py:2465-2560`

**التعديل:**
```python
def _deduct_driver_balance(
    self,
    driver_id: str,
    amount: Decimal,
    check_balance: bool = True,
    driver_type: Optional[str] = None  # 🔑 NEW
) -> bool:
    # 🔑 منطق السائقين: EXTERNAL له Store
    if driver_type == OrderDelivery.DriverType.EXTERNAL:
        driver = User.objects.get(id=driver_id)
        # البحث عن Store للسائق (من نوع LOGISTICS)
        driver_store = Store.objects.filter(
            owner=driver,
            store_type=StoreType.LOGISTICS
        ).first()
        
        if driver_store:
            # استخدام Store كـ vendor
            owner_id = abs(hash(driver_store.owner.id))
            balance, created = VendorBalance.objects.select_for_update().get_or_create(
                owner_type='vendor',  # 🔑 vendor وليس driver
                owner_id=owner_id,
                ...
            )
        else:
            # fallback: استخدام User (للتوافق مع البيانات القديمة)
            owner_id = abs(hash(driver.id))
            balance, created = VendorBalance.objects.select_for_update().get_or_create(
                owner_type='driver',  # fallback
                owner_id=owner_id,
                ...
            )
    else:
        # INTERNAL - لا يخصم منه
        raise ValueError(f"Cannot deduct from INTERNAL driver")
```

**النتيجة:**
- ✅ استخدام Store للسائق EXTERNAL
- ✅ استخدام `owner_type='vendor'` بدلاً من `'driver'`
- ✅ fallback للتوافق مع البيانات القديمة

---

### 2️⃣ **تعديل `_reserve_refund_amounts`**

**الملف:** `apps/orders/services.py:1772-1817`

**التعديل:**
```python
# 🔑 البحث عن Store للسائق (من نوع LOGISTICS)
driver_store = Store.objects.filter(
    owner=driver,
    store_type=StoreType.LOGISTICS
).first()

if driver_store:
    # استخدام Store كـ vendor
    owner_id = abs(hash(driver_store.owner.id))
    balance, _ = VendorBalance.objects.select_for_update().get_or_create(
        owner_type='vendor',  # 🔑 vendor وليس driver
        owner_id=owner_id,
        ...
    )
```

**النتيجة:**
- ✅ حجز الأموال من Store للسائق EXTERNAL
- ✅ استخدام `owner_type='vendor'`

---

### 3️⃣ **تعديل `_release_reserved_amounts`**

**الملف:** `apps/orders/services.py:1856-1883`

**التعديل:**
```python
# 🔑 البحث عن Store للسائق (من نوع LOGISTICS)
driver_store = Store.objects.filter(
    owner=driver,
    store_type=StoreType.LOGISTICS
).first()

if driver_store:
    # استخدام Store كـ vendor
    owner_id = abs(hash(driver_store.owner.id))
    balance = VendorBalance.objects.select_for_update().get(
        owner_type='vendor',  # 🔑 vendor وليس driver
        owner_id=owner_id
    )
```

**النتيجة:**
- ✅ إطلاق الأموال من Store للسائق EXTERNAL
- ✅ استخدام `owner_type='vendor'`

---

### 4️⃣ **تعديل `_create_payment_session`**

**الملف:** `apps/orders/services.py:866-889`

**التعديل:**
```python
# 🔑 البحث عن Store للسائق (من نوع LOGISTICS)
driver_store = Store.objects.filter(
    owner=driver,
    store_type=StoreType.LOGISTICS
).first()

if driver_store and driver_store.tap_account_id:
    # استخدام Store.tap_account_id
    driver_tap_id = driver_store.tap_account_id
elif hasattr(driver, 'driver_profile') and driver.driver_profile.tap_account_id:
    # fallback: استخدام driver_profile.tap_account_id
    driver_tap_id = driver.driver_profile.tap_account_id
```

**النتيجة:**
- ✅ استخدام `Store.tap_account_id` للسائق EXTERNAL
- ✅ fallback للتوافق مع البيانات القديمة

---

### 5️⃣ **تعديل `_update_driver_balance` في signals.py**

**الملف:** `apps/finance/signals.py:366-420`

**التعديل:**
```python
def _update_driver_balance(driver_id: str, amount: Decimal, driver_type: Optional[str] = None):
    # 🔑 منطق السائقين: فقط EXTERNAL يُحدث رصيده
    if driver_type == OrderDelivery.DriverType.INTERNAL:
        return  # INTERNAL - لا يُحدث رصيده
    
    # 🔑 البحث عن Store للسائق (من نوع LOGISTICS)
    driver_store = Store.objects.filter(
        owner=driver,
        store_type=StoreType.LOGISTICS
    ).first()
    
    if driver_store:
        # استخدام Store كـ vendor
        owner_id = abs(hash(driver_store.owner.id))
        balance, created = VendorBalance.objects.select_for_update().get_or_create(
            owner_type='vendor',  # 🔑 vendor وليس driver
            owner_id=owner_id,
            ...
        )
```

**النتيجة:**
- ✅ تحديث رصيد Store للسائق EXTERNAL
- ✅ استخدام `owner_type='vendor'`

---

### 6️⃣ **تعديل استدعاء `_deduct_driver_balance` في `process_refund`**

**الملف:** `apps/orders/services.py:2239-2243`

**التعديل:**
```python
self._deduct_driver_balance(
    driver_id=str(driver_distribution.recipient_id),
    amount=driver_distribution.refund_amount,
    check_balance=True,
    driver_type=driver_type  # 🔑 تمرير نوع السائق
)
```

**النتيجة:**
- ✅ تمرير `driver_type` للدالة

---

## 📊 **النتائج**

### ✅ **قبل التعديل:**
- ❌ السائق EXTERNAL يُعامل كـ User عادي
- ❌ استخدام `owner_type='driver'`
- ❌ استخدام `driver_profile.tap_account_id`
- ❌ لا يوجد Store للسائق

### ✅ **بعد التعديل:**
- ✅ السائق EXTERNAL له Store (من نوع LOGISTICS)
- ✅ يُعامل كـ vendor في جميع العمليات المالية
- ✅ استخدام `owner_type='vendor'`
- ✅ استخدام `Store.tap_account_id`
- ✅ fallback للتوافق مع البيانات القديمة

---

## 🔒 **التحقق من التطبيق**

### ✅ **الملفات المعدلة:**
1. ✅ `apps/orders/services.py` - تعديل `_deduct_driver_balance`, `_reserve_refund_amounts`, `_release_reserved_amounts`, `_create_payment_session`, `process_refund`
2. ✅ `apps/finance/signals.py` - تعديل `_update_driver_balance`

### ✅ **التحقق من الكود:**
- ✅ لا توجد أخطاء linter
- ✅ جميع التعديلات متسقة
- ✅ المنطق مطبق بشكل صحيح
- ✅ fallback للتوافق مع البيانات القديمة

---

## 🚀 **الخطوات التالية**

### 1. التأكد من أن السائقين EXTERNAL لديهم Store:
- عند تسجيل سائق EXTERNAL، يجب إنشاء Store له (من نوع LOGISTICS)
- أو تحديث البيانات الموجودة لربط السائقين بـ Store

### 2. تحديث API التسجيل:
- التأكد من أن `register_driver` ينشئ Store للسائق EXTERNAL

### 3. تحديث Frontend:
- التأكد من أن واجهة تسجيل السائقين تطلب إنشاء Store

---

## ✅ **الخلاصة**

تم تطبيق منطق السائقين الطرف الثالث بشكل صحيح:
- ✅ **EXTERNAL:** له Store (من نوع LOGISTICS) - يُعامل كـ vendor
- ✅ **INTERNAL:** موظف عند المورد - المال للمورد

**الحالة:** ✅ **تم التطبيق بنجاح** 🎯

---

**تم التطبيق بواسطة:** Auto  
**التاريخ:** 2025-12-11  
**الأولوية:** 🔴 **حرج جداً**  
**الحالة:** ✅ **تم التطبيق**



