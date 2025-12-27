# قائمة اختبار التشغيل - Vendor Dashboard
# Smoke Test Checklist - Vendor Dashboard

**التاريخ:** 2025-12-10  
**الحالة:** 🔄 **قيد الاختبار**

---

## ✅ ما تم التحقق منه

### 1. الملفات ✅
- ✅ VendorDashboard.jsx موجود
- ✅ StatCard.jsx موجود
- ✅ SmartTable.jsx موجود
- ✅ RevenueChart.jsx موجود
- ✅ ProductWizard.jsx موجود

### 2. الـ Imports ✅
- ✅ useAuth من '../../../App'
- ✅ useToast من '../../ui/toast'
- ✅ axios من '../../../config/axios/interceptors'
- ✅ جميع UI Components موجودة

### 3. الـ Exports ✅
- ✅ جميع المكونات تستخدم export default

### 4. Routing ✅
- ✅ Route `/vendor/dashboard` موجود
- ✅ Route `/supplier/dashboard` موجود

---

## 🔄 ما يتم اختباره الآن

### 1. تشغيل الخادم
```bash
cd frontend
npm start
```

**الحالة:** 🔄 قيد التشغيل في الخلفية

---

## 📋 قائمة الاختبار

### ✅ اختبار 1: الواجهة الأساسية
- [ ] فتح `http://localhost:3000/vendor/dashboard`
- [ ] الواجهة تظهر بدون أخطاء
- [ ] Header يظهر بشكل صحيح
- [ ] Tabs Navigation يظهر

### ✅ اختبار 2: التبويبات
- [ ] التبويب "الرئيسية" يعمل
- [ ] التبويب "المنتجات" يعمل
- [ ] التبويب "الطلبات" يعمل
- [ ] التبويب "الأسطول" يعمل (Placeholder)
- [ ] التبويب "المفاوضات" يعمل (Placeholder)
- [ ] التنقل بين التبويبات سلس

### ✅ اختبار 3: Stats Overview
- [ ] StatCards تظهر (4 بطاقات)
- [ ] القيم تظهر بشكل صحيح
- [ ] الأيقونات تظهر
- [ ] Revenue Chart يظهر

### ✅ اختبار 4: Products Management
- [ ] SmartTable يظهر
- [ ] المنتجات تظهر (أو رسالة "لا توجد بيانات")
- [ ] زر "إضافة منتج" يعمل
- [ ] ProductWizard يفتح في Dialog
- [ ] ProductWizard يغلق بشكل صحيح

### ✅ اختبار 5: Orders Kanban
- [ ] 4 أعمدة تظهر
- [ ] الطلبات تظهر في الأعمدة الصحيحة
- [ ] النقر على بطاقة الطلب يعمل (Toast يظهر)

### ✅ اختبار 6: APIs
- [ ] `/stores/vendor/store/stats` يعمل
- [ ] `/products/vendor/products` يعمل
- [ ] `/orders/vendor/orders` يعمل
- [ ] الأخطاء تظهر بشكل واضح (إذا فشلت)

### ✅ اختبار 7: Global Action Button
- [ ] الزر العائم يظهر
- [ ] النقر عليه يفتح ProductWizard

### ✅ اختبار 8: Inventory Alerts
- [ ] التنبيهات تظهر (إذا كان هناك منتجات منخفضة المخزون)
- [ ] Alert Bar في Header يعمل

---

## ⚠️ المشاكل المحتملة

### 1. CORS Errors
**السبب:** Backend غير متصل
**الحل:** التأكد من تشغيل Docker containers

### 2. 401 Unauthorized
**السبب:** Token غير موجود أو منتهي
**الحل:** تسجيل الدخول أولاً

### 3. 404 Not Found
**السبب:** Route غير موجود
**الحل:** التحقق من App.js routing

### 4. Import Errors
**السبب:** مسار خاطئ
**الحل:** التحقق من المسارات النسبية

---

## 📝 ملاحظات الاختبار

**سيتم تسجيل أي أخطاء هنا:**

---

## 🎯 النتيجة المتوقعة

**بعد الاختبار، يجب أن:**
- ✅ الواجهة تظهر بشكل صحيح
- ✅ التبويبات تعمل بسلاسة
- ✅ ProductWizard يفتح ويغلق
- ⚠️ APIs قد تظهر أخطاء (إذا لم تكن البيانات موجودة) - هذا طبيعي

---

**جاهز للاختبار! 🚀**



