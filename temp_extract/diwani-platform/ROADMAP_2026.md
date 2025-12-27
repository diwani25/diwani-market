# خارطة الطريق - منصة ديواني 2026
# Diwani Platform 2026 Roadmap

## 📋 نظرة عامة (Overview)

هذه الخارطة تحول منصة ديواني من "متجر إلكتروني" إلى "نظام ذكي متكامل" للمشاريع الإنشائية الكبيرة.

---

## 🎯 المرحلة 0: تنظيف الديون التقنية (Technical Debt Cleanup)
**المدة:** أسبوع واحد  
**الحالة:** ✅ **مكتمل**

### ✅ ما تم إنجازه:

1. **حذف Backend القديم (FastAPI + MongoDB)**
   - ✅ حذف `backend/server.py`
   - ✅ حذف `backend/requirements.txt`
   - ✅ إزالة الغموض والازدواجية

2. **توحيد بيئة الاختبار**
   - ✅ تحديث `conftest.py` لاستخدام PostgreSQL + PostGIS
   - ✅ تحديث `config/settings/test.py` لاستخدام PostgreSQL
   - ✅ حل مشكلة فشل اختبارات PostGIS
   - ✅ ضمان تطابق البيئات (Development = Test = Production)

3. **Axios Interceptors (Frontend Hardening)**
   - ✅ تجديد التوكن التلقائي (Silent Refresh)
   - ✅ إعادة المحاولة الذكية (Exponential Backoff)
   - ✅ معالجة الأخطاء المركزية
   - ✅ Logging للطلبات (Development Mode)
   - ✅ معالجة 401, 429, 5xx, Network Errors

### 📁 الملفات المعدلة:
- `frontend/src/config/axios/interceptors.js` (جديد)
- `frontend/src/App.js` (محدث)
- `backend/tests/conftest.py` (محدث)
- `backend/config/settings/test.py` (محدث)
- `backend/` (محذوف - FastAPI القديم)

---

## 🚀 المرحلة 1: الإطلاق التجريبي (Beta Launch)
**المدة:** 2-3 أسابيع  
**الحالة:** 🔄 **قيد التطوير**

### الأهداف:

1. **لوحة تحكم الموردين (Web Dashboard)**
   - إدارة المنتجات (CRUD)
   - إدارة الطلبات
   - إحصائيات المبيعات
   - إدارة المخزون

2. **تفعيل المدفوعات الحقيقية**
   - تكامل Tap Payment (Production)
   - Webhooks للدفع
   - معالجة الاسترداد

3. **اختبارات شاملة**
   - اختبار Race Conditions (100+ طلب متوازي)
   - اختبار Load Testing (Locust)
   - اختبار Integration Tests

---

## 🧠 المرحلة 2: الذكاء التشغيلي (Operational Intelligence)
**المدة:** 4-6 أسابيع  
**الحالة:** 📋 **مخطط**

### 2.1 المهندس الذكي (AI Blueprint Analyzer)

**الهدف:** تحليل المخططات الهندسية تلقائياً لاستخراج جداول الكميات

**التقنيات:**
- Vision AI (GPT-4 Vision / Claude Vision)
- OCR للمخططات (PDF/CAD)
- NLP لاستخراج الكميات

**البنية:**
```
apps/ai/
  ├── services/
  │   ├── blueprint_analyzer.py    # خدمة التحليل الرئيسية
  │   ├── vision_service.py         # Vision AI Integration
  │   └── quantity_extractor.py     # استخراج الكميات
  ├── models.py                      # Blueprint, QuantityItem
  └── api.py                         # REST API
```

**الميزات:**
- رفع المخطط (PDF/CAD)
- تحليل تلقائي
- استخراج الكميات (أسمنت، حديد، رمل، إلخ)
- اقتراح المنتجات المناسبة
- إنشاء طلب تلقائي

### 2.2 محرك القواعد الصارم (Strict Policy Engine)

**الهدف:** منع الإجراءات غير المنطقية (مثل: إلغاء الخرسانة بعد الخلط)

**التقنيات:**
- Finite State Machine (FSM)
- Business Rules Engine

**البنية:**
```
apps/core/
  ├── policy_engine/
  │   ├── fsm.py                     # Finite State Machine
  │   ├── rules.py                   # Business Rules
  │   └── validators.py              # Policy Validators
```

**القواعد:**
- منع إلغاء الخرسانة بعد الخلط
- منع إلغاء الطلبات بعد الشحن
- منع تعديل الكميات بعد التأكيد
- قواعد خاصة للمنتجات الخطرة

### 2.3 التسعير الديناميكي (Dynamic Pricing)

**الهدف:** تسعير ذكي للمعدات الثقيلة بناءً على:
- المسافة
- الكمية
- الوقت (ذروة/غير ذروة)
- الطلب الحالي

**البنية:**
```
apps/products/
  ├── pricing/
  │   ├── dynamic_pricing.py        # محرك التسعير الديناميكي
  │   ├── strategies.py              # استراتيجيات التسعير
  │   └── factors.py                 # عوامل التسعير
```

**الاستراتيجيات:**
- السعر بالمسافة (Distance-based)
- السعر بالكمية (Volume-based)
- السعر بالوقت (Time-based)
- السعر بالطلب (Demand-based)

---

## 🚚 المرحلة 3: المتانة اللوجستية (Logistics Resilience)
**المدة:** 3-4 أسابيع  
**الحالة:** 📋 **مخطط**

### 3.1 Offline-First Driver App

**الهدف:** تطبيق سائق يعمل بدون إنترنت

**التقنيات:**
- Local-First Architecture
- IndexedDB / SQLite (Mobile)
- Sync Queue
- Conflict Resolution

**الميزات:**
- تخزين عمليات التسليم محلياً
- رفع الصور عند عودة الإنترنت
- تحديث الحالة بدون إنترنت
- مزامنة تلقائية عند الاتصال

### 3.2 السياج الجغرافي الصارم (Geofencing Enforcement)

**الهدف:** منع السائق من إغلاق الطلب إلا داخل موقع العمل

**التقنيات:**
- GPS Tracking
- Geofencing API
- Real-time Location

**الميزات:**
- تحديد موقع العمل (من المخطط)
- التحقق من GPS قبل "تم التسليم"
- تنبيهات إذا كان خارج الموقع
- تسجيل الموقع الفعلي

---

## 🏗️ المرحلة 4: البنية التحتية كـ كود (Infrastructure as Code)
**المدة:** 2-3 أسابيع  
**الحالة:** 📋 **مخطط**

### 4.1 Terraform

**الهدف:** بناء البيئة كاملة بضغطة زر

**البنية:**
```
infrastructure/
  ├── terraform/
  │   ├── main.tf                   # Configuration الرئيسي
  │   ├── variables.tf              # المتغيرات
  │   ├── outputs.tf                # المخرجات
  │   ├── modules/
  │   │   ├── database/             # PostgreSQL
  │   │   ├── redis/                # Redis
  │   │   ├── elasticsearch/        # Elasticsearch
  │   │   └── compute/              # Django Backend
  │   └── environments/
  │       ├── dev/                   # Development
  │       ├── staging/               # Staging
  │       └── production/            # Production
```

**المزودون المدعومون:**
- Hetzner Cloud
- AWS
- DigitalOcean

### 4.2 المراقبة الاستباقية (Observability)

**الهدف:** تتبع مسار الطلب من لحظة الضغط حتى قاعدة البيانات

**التقنيات:**
- OpenTelemetry
- Distributed Tracing
- Metrics (Prometheus)
- Logging (ELK Stack)

**البنية:**
```
apps/core/
  ├── observability/
  │   ├── tracing.py                 # OpenTelemetry Setup
  │   ├── metrics.py                 # Custom Metrics
  │   └── logging.py                 # Structured Logging
```

**المقاييس:**
- زمن استجابة API
- زمن قاعدة البيانات
- زمن Redis
- زمن Elasticsearch
- معدل الأخطاء
- معدل النجاح

---

## 📊 الجدول الزمني (Timeline)

| المرحلة | المدة | الحالة | الأولوية |
|---------|-------|--------|----------|
| **0. تنظيف الديون التقنية** | 1 أسبوع | ✅ مكتمل | 🔴 عالية |
| **1. الإطلاق التجريبي** | 2-3 أسابيع | 🔄 قيد التطوير | 🔴 عالية |
| **2. الذكاء التشغيلي** | 4-6 أسابيع | 📋 مخطط | 🟡 متوسطة |
| **3. المتانة اللوجستية** | 3-4 أسابيع | 📋 مخطط | 🟡 متوسطة |
| **4. البنية التحتية** | 2-3 أسابيع | 📋 مخطط | 🟢 منخفضة |

---

## 🎯 النتائج المتوقعة

### بعد المرحلة 1:
- ✅ منصة جاهزة للإطلاق التجريبي
- ✅ حماية كاملة ضد Race Conditions
- ✅ نظام دفع متكامل

### بعد المرحلة 2:
- ✅ تحليل تلقائي للمخططات
- ✅ قواعد صارمة تمنع الأخطاء
- ✅ تسعير ذكي ديناميكي

### بعد المرحلة 3:
- ✅ تطبيق سائق يعمل بدون إنترنت
- ✅ حماية جغرافية ضد الاحتيال

### بعد المرحلة 4:
- ✅ بنية تحتية قابلة للتوسع
- ✅ مراقبة استباقية شاملة

---

## 📝 ملاحظات مهمة

1. **الأولوية:** المرحلة 0 و 1 هي الأهم للإطلاق
2. **المرونة:** يمكن تعديل الجدول حسب الأولويات
3. **الجودة:** كل مرحلة تخضع لاختبارات شاملة
4. **التوثيق:** كل ميزة جديدة موثقة بالكامل

---

**آخر تحديث:** 2025-12-09  
**الإصدار:** 1.0.0


