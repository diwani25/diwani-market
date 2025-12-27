# فحص دقيق لخطأ 403 على السيرفر البعيد

## السيرفر: fathi@34.166.88.245

---

## 🔍 **المرحلة 1: فحص حالة الحاويات**

### على السيرفر (SSH):

```bash
# 1. التحقق من حالة جميع الحاويات
docker ps -a

# 2. التحقق من حالة حاوية nginx
docker inspect diwani_nginx_prod | grep -i "status\|health"

# 3. التحقق من حالة حاوية backend
docker inspect diwani_backend_prod | grep -i "status\|health"

# 4. التحقق من الشبكات
docker network ls
docker network inspect diwani_internal
```

---

## 📋 **المرحلة 2: فحص إعدادات nginx الحالية**

```bash
# 1. عرض إعدادات nginx الحالية
docker exec diwani_nginx_prod cat /etc/nginx/nginx.conf

# 2. التحقق من صحة إعدادات nginx
docker exec diwani_nginx_prod nginx -t

# 3. فحص location /api/ في nginx
docker exec diwani_nginx_prod cat /etc/nginx/nginx.conf | grep -A 20 "location /api/"

# 4. فحص وجود CORS headers
docker exec diwani_nginx_prod cat /etc/nginx/nginx.conf | grep -i "cors\|access-control"
```

---

## 📋 **المرحلة 3: فحص سجلات nginx**

```bash
# 1. عرض آخر 100 سطر من سجلات nginx
docker logs diwani_nginx_prod --tail 100

# 2. البحث عن أخطاء 403
docker logs diwani_nginx_prod --tail 500 | grep -i "403\|forbidden"

# 3. البحث عن أخطاء CORS
docker logs diwani_nginx_prod --tail 500 | grep -i "cors\|origin"

# 4. عرض سجلات الوصول (access logs)
docker exec diwani_nginx_prod tail -100 /var/log/nginx/access.log

# 5. عرض سجلات الأخطاء (error logs)
docker exec diwani_nginx_prod tail -100 /var/log/nginx/error.log
```

---

## 📋 **المرحلة 4: فحص إعدادات Django الحالية**

```bash
# 1. التحقق من إعدادات production.py
docker exec diwani_backend_prod cat /app/config/settings/production.py | grep -A 10 "CSRF_TRUSTED_ORIGINS"
docker exec diwani_backend_prod cat /app/config/settings/production.py | grep -A 10 "CORS_ALLOWED_ORIGINS"

# 2. التحقق من إعدادات base.py
docker exec diwani_backend_prod cat /app/config/settings/base.py | grep -A 10 "CORS_ALLOWED_ORIGINS"

# 3. التحقق من ALLOWED_HOSTS
docker exec diwani_backend_prod python manage.py shell -c "from django.conf import settings; print('ALLOWED_HOSTS:', settings.ALLOWED_HOSTS)"
docker exec diwani_backend_prod python manage.py shell -c "from django.conf import settings; print('CSRF_TRUSTED_ORIGINS:', settings.CSRF_TRUSTED_ORIGINS)"
docker exec diwani_backend_prod python manage.py shell -c "from django.conf import settings; print('CORS_ALLOWED_ORIGINS:', settings.CORS_ALLOWED_ORIGINS)"
```

---

## 📋 **المرحلة 5: فحص سجلات Django Backend**

```bash
# 1. عرض آخر 100 سطر من سجلات backend
docker logs diwani_backend_prod --tail 100

# 2. البحث عن أخطاء 403
docker logs diwani_backend_prod --tail 500 | grep -i "403\|forbidden"

# 3. البحث عن أخطاء CSRF
docker logs diwani_backend_prod --tail 500 | grep -i "csrf\|csrf_"

# 4. البحث عن أخطاء CORS
docker logs diwani_backend_prod --tail 500 | grep -i "cors\|origin"

# 5. البحث عن أخطاء middleware
docker logs diwani_backend_prod --tail 500 | grep -i "middleware\|403"
```

---

## 📋 **المرحلة 6: فحص المسارات والملفات**

```bash
# 1. التحقق من وجود ملف nginx.prod.conf على السيرفر
ls -la /opt/diwani-platform/docker/nginx.prod.conf

# 2. عرض محتوى nginx.prod.conf الحالي
cat /opt/diwani-platform/docker/nginx.prod.conf

# 3. التحقق من وجود ملف production.py
ls -la /opt/diwani-platform/backend/config/settings/production.py

# 4. عرض محتوى production.py (CSRF و CORS فقط)
cat /opt/diwani-platform/backend/config/settings/production.py | grep -A 15 "CSRF_TRUSTED_ORIGINS"
cat /opt/diwani-platform/backend/config/settings/production.py | grep -A 15 "CORS_ALLOWED_ORIGINS"

# 5. التحقق من mount points في nginx container
docker inspect diwani_nginx_prod | grep -A 10 "Mounts"

# 6. التحقق من mount points في backend container
docker inspect diwani_backend_prod | grep -A 10 "Mounts"
```

---

## 📋 **المرحلة 7: اختبار مباشر للـ API**

```bash
# 1. اختبار health endpoint من داخل السيرفر
curl -v http://localhost/api/health/
curl -v http://localhost/api/v1/health/

# 2. اختبار مع Origin header (CORS preflight)
curl -v -X OPTIONS http://localhost/api/v1/health/ \
  -H "Origin: https://diwanico.com" \
  -H "Access-Control-Request-Method: GET" \
  -H "Access-Control-Request-Headers: Authorization"

# 3. اختبار من داخل حاوية backend
docker exec diwani_backend_prod curl -v http://localhost:8000/api/health/

# 4. اختبار من داخل حاوية nginx
docker exec diwani_nginx_prod curl -v http://diwani_backend:8000/api/health/
```

---

## 📋 **المرحلة 8: فحص متغيرات البيئة**

```bash
# 1. عرض متغيرات البيئة في backend container
docker exec diwani_backend_prod env | grep -i "DJANGO\|CORS\|CSRF\|ALLOWED"

# 2. التحقق من ملف .env
cat /opt/diwani-platform/backend/.env | grep -i "ALLOWED_HOSTS\|CORS\|CSRF"
```

---

## 📊 **تجميع النتائج**

بعد تنفيذ جميع الأوامر أعلاه، يجب جمع:

1. ✅ حالة الحاويات (جميعها healthy؟)
2. ✅ إعدادات nginx الحالية (هل تحتوي على CORS headers؟)
3. ✅ إعدادات Django الحالية (CSRF_TRUSTED_ORIGINS و CORS_ALLOWED_ORIGINS)
4. ✅ السجلات (أخطاء 403، CSRF، CORS)
5. ✅ المسارات (هل الملفات موجودة في الأماكن الصحيحة؟)
6. ✅ نتائج الاختبارات المباشرة

---

## ⚠️ **ملاحظات مهمة**

- **لا تقم بأي تعديلات** حتى تكتمل جميع مراحل الفحص
- **سجّل جميع النتائج** لتحديد المشكلة بدقة
- **تحقق من المسارات** - قد تكون مختلفة عن المتوقع
- **راجع السجلات بعناية** - قد تحتوي على معلومات مهمة



