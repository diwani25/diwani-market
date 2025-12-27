# خطوات الفحص والإصلاح على السيرفر البعيد

## المرحلة 1: فحص الوضع الحالي (بدون أي تغييرات)

### الخطوة 1.1: الاتصال بالسيرفر
```bash
ssh -i "C:\Users\sabri\.ssh\diwani_key" fathi@34.166.88.245
```

### الخطوة 1.2: فحص بنية المجلدات الفعلية
```bash
# فحص المجلد الرئيسي
ls -la /opt/

# فحص محتويات diwani-platform
ls -la /opt/diwani-platform/

# فحص هل يوجد frontend
ls -la /opt/diwani-platform/frontend/ 2>/dev/null || echo "مجلد frontend غير موجود"

# فحص هل يوجد frontend/src
ls -la /opt/diwani-platform/frontend/src/ 2>/dev/null || echo "مجلد src غير موجود"

# فحص هل يوجد frontend/build
ls -la /opt/diwani-platform/frontend/build/ 2>/dev/null || echo "مجلد build غير موجود"
```

### الخطوة 1.3: فحص حالة الحاويات
```bash
# حالة جميع الحاويات
docker ps -a | grep diwani

# فحص nginx configuration الفعلي
docker exec diwani_nginx_prod cat /etc/nginx/nginx.conf | grep -A 5 "location /"
```

### الخطوة 1.4: فحص ما يقدمه nginx حالياً
```bash
# فحص المسار الفعلي لـ html
docker inspect diwani_nginx_prod | grep -A 10 "Mounts" | grep html

# اختبار ما يتم تقديمه
curl -k https://localhost/ | head -20
```

### الخطوة 1.5: فحص docker-compose.prod.yml الفعلي
```bash
cat /opt/diwani-platform/docker-compose.prod.yml | grep -A 2 "frontend/build"
```

## المرحلة 2: تحديد الخطة بناءً على النتائج الفعلية

**سأنتظر نتائج الفحص أولاً قبل تحديد الخطوات التالية**

## ملاحظات مهمة

- ❌ لا تحذف أي شيء قبل التأكد
- ❌ لا تفترض وجود ملفات دون التحقق
- ✅ افحص كل شيء أولاً
- ✅ اعمل نسخة احتياطية قبل أي تغيير
- ✅ اختبر كل خطوة قبل الانتقال للتالية
