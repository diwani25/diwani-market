# 🏗️ نظام المناقصات (RFQ/Tenders) - Implementation

**التاريخ:** 2025-12-10  
**الحالة:** ✅ **تم التنفيذ**

---

## 📋 ما تم إنجازه

### 1. ✅ Tenders App

تم إنشاء تطبيق جديد: `apps/tenders`

**الملفات:**
- ✅ `models.py` - TenderRequest و TenderProposal
- ✅ `services.py` - MatchingService و TenderService
- ✅ `apps.py` - إعدادات التطبيق
- ✅ تم إضافته إلى `INSTALLED_APPS`

---

### 2. ✅ Models

#### TenderRequest (طلب المناقصة)
- ✅ `customer`: العميل
- ✅ `title`: العنوان (مثال: "مطلوب خرسانة وحديد لفيلا 400م")
- ✅ `description`: الوصف التفصيلي
- ✅ `location` (PostGIS): موقع المشروع
- ✅ `categories` (ManyToMany): التصنيفات المرتبطة
- ✅ `budget_min/max`: الميزانية (اختياري)
- ✅ `deadline`: موعد إغلاق المناقصة
- ✅ `attachments`: الملفات المرفقة (PDF, CAD, etc.)
- ✅ `status`: الحالة (DRAFT, OPEN, CLOSED, AWARDED, CANCELLED)

#### TenderProposal (عرض السعر)
- ✅ `tender`: رابط المناقصة
- ✅ `vendor`: المورد
- ✅ `price`: السعر المقترح
- ✅ `notes`: ملاحظات (مثل: "شامل الضريبة والتوصيل")
- ✅ `attachments`: ملفات عرض السعر
- ✅ `status`: الحالة (PENDING, ACCEPTED, REJECTED, WITHDRAWN)
- ✅ `unique_together`: مورد واحد = عرض واحد لكل مناقصة

---

### 3. ✅ Smart Matching Service

**MatchingService.find_matching_vendors():**
- ✅ **التصنيفات:** يجد الموردين الذين يبيعون في نفس التصنيفات
- ✅ **الموقع:** يفلتر الموردين ضمن نطاق المسافة (PostGIS `distance_lte`)
- ✅ **النشاط:** يفلتر الموردين النشطين والمتحققين
- ✅ **الترتيب:** يرتب حسب المسافة (الأقرب أولاً)

**الكود:**
```python
# 1. الحصول على التصنيفات المطلوبة
category_ids = tender.categories.values_list('id', flat=True)

# 2. البحث عن الموردين الذين يبيعون في هذه التصنيفات
vendor_ids_with_categories = Product.objects.filter(
    category_id__in=category_ids,
    vendor__is_active=True,
    vendor__verification_status='verified'
).values_list('vendor_id', flat=True).distinct()

# 3. تصفية حسب الموقع الجغرافي
matching_vendors = Store.objects.filter(
    id__in=vendor_ids_with_categories,
    is_active=True,
    verification_status='verified',
    location__isnull=False
).filter(
    location__distance_lte=(tender.location, D(km=max_distance_km))
).order_by('location__distance')[:limit]
```

---

### 4. ✅ TenderService

**Methods:**
- ✅ `create_tender()`: إنشاء مناقصة جديدة
- ✅ `publish_tender()`: نشر المناقصة وإرسال الإشعارات
- ✅ `create_proposal()`: إنشاء عرض سعر
- ✅ `accept_proposal()`: قبول عرض سعر
- ✅ `convert_to_order()`: تحويل العرض المقبول إلى طلب

---

## 🎯 الفوائد

### 1. التوجيه الذكي
- ✅ **لا SPAM:** إشعارات فقط للموردين المناسبين
- ✅ **دقة عالية:** مطابقة بناءً على التصنيفات والموقع
- ✅ **كفاءة:** PostGIS للبحث الجغرافي السريع

### 2. تجربة المورد
- ✅ **عروض منظمة:** عرض واحد لكل مناقصة
- ✅ **ملفات مرفقة:** إمكانية رفع عرض سعر PDF
- ✅ **تتبع الحالة:** معرفة حالة العرض (مقبول/مرفوض)

### 3. تجربة العميل
- ✅ **مناقصة واحدة:** طلب واحد معقد
- ✅ **مقارنة العروض:** رؤية جميع العروض
- ✅ **تحويل سهل:** تحويل العرض المقبول إلى طلب

---

## 📝 الخطوات التالية

### 1. Migration
```bash
docker exec diwani_backend python manage.py makemigrations tenders
docker exec diwani_backend python manage.py migrate tenders
```

### 2. API Endpoints
- [ ] `POST /tenders` - إنشاء مناقصة
- [ ] `GET /tenders` - قائمة المناقصات
- [ ] `GET /tenders/{id}` - تفاصيل المناقصة
- [ ] `POST /tenders/{id}/publish` - نشر المناقصة
- [ ] `POST /tenders/{id}/proposals` - تقديم عرض سعر
- [ ] `GET /tenders/{id}/proposals` - قائمة العروض
- [ ] `POST /tenders/proposals/{id}/accept` - قبول عرض

### 3. Notifications
- [ ] إضافة `send_tender_notification()` في NotificationService
- [ ] إشعارات Push للموردين المناسبين

### 4. Frontend
- [ ] واجهة إنشاء مناقصة
- [ ] واجهة عرض المناقصات
- [ ] واجهة تقديم عرض سعر
- [ ] واجهة مقارنة العروض

---

## ✅ الخلاصة

تم تنفيذ نظام المناقصات بنجاح:
- ✅ Models: TenderRequest و TenderProposal
- ✅ Smart Matching: MatchingService
- ✅ TenderService: إدارة المناقصات
- ✅ PostGIS Integration: البحث الجغرافي

**الحالة:** جاهز للـ Migration والاختبار

---

**تم التنفيذ:** 2025-12-10



