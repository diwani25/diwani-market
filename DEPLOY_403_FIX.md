# تعليمات رفع إصلاح خطأ 403

## الملفات المعدلة التي يجب رفعها:

### 1. nginx.prod.conf
**المسار المحلي:** `diwani-platform/docker/nginx.prod.conf`  
**المسار على السيرفر:** `/opt/diwani-platform/docker/nginx.prod.conf`

### 2. production.py (Django Settings)
**المسار المحلي:** `diwani-platform/backend/config/settings/production.py`  
**المسار على السيرفر:** `/opt/diwani-platform/backend/config/settings/production.py`

### 3. middleware.py (مع instrumentation logs)
**المسار المحلي:** `diwani-platform/backend/apps/core/middleware.py`  
**المسار على السيرفر:** `/opt/diwani-platform/backend/apps/core/middleware.py`

### 4. asgi.py (مع instrumentation logs)
**المسار المحلي:** `diwani-platform/backend/config/asgi.py`  
**المسار على السيرفر:** `/opt/diwani-platform/backend/config/asgi.py`

## خطوات الرفع والتطبيق:

### على السيرفر (SSH):

```bash
# 1. ارفع الملفات (من جهازك المحلي)
# استخدم scp أو أي طريقة أخرى لرفع الملفات

# 2. تحقق من صحة إعدادات nginx
docker exec diwani_nginx_prod nginx -t

# 3. أعد تحميل nginx (بدون إعادة تشغيل)
docker exec diwani_nginx_prod nginx -s reload

# 4. أعد بناء حاوية backend (للتأكد من تحديث الكود)
cd /opt/diwani-platform
docker-compose -f docker-compose.prod.yml build backend

# 5. أعد تشغيل حاوية backend
docker restart diwani_backend_prod

# 6. تحقق من السجلات
docker logs diwani_backend_prod --tail 50
docker logs diwani_nginx_prod --tail 50
```

## ملاحظات مهمة:

1. **nginx.prod.conf**: تمت إضافة CORS headers في `location /api/` لمعالجة طلبات CORS preflight
2. **production.py**: تم تحسين `CSRF_TRUSTED_ORIGINS` و `CORS_ALLOWED_ORIGINS`
3. **middleware.py & asgi.py**: تحتوي على instrumentation logs للتشخيص (يمكن إزالتها لاحقاً)

## إذا استمرت المشكلة:

تحقق من:
- سجلات nginx: `docker logs diwani_nginx_prod --tail 100 | grep -i "403\|forbidden\|cors"`
- سجلات backend: `docker logs diwani_backend_prod --tail 100 | grep -i "403\|forbidden\|csrf\|cors"`
- ملف debug.log (إذا كان موجوداً): `/opt/diwani-platform/.cursor/debug.log`



