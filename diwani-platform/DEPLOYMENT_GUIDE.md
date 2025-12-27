# دليل النشر على السيرفر
## Production Deployment Guide

**التاريخ:** 2025-12-11  
**السيرفر:** Ubuntu 24.04.3 LTS - 78.47.223.71

---

## 📋 **المتطلبات**

### 1. السيرفر:
- ✅ Ubuntu 24.04.3 LTS
- ✅ Docker & Docker Compose
- ✅ مساحة كافية (10GB+)
- ✅ ذاكرة (4GB+)

### 2. الملفات المطلوبة:
- ✅ `docker-compose.prod.yml`
- ✅ `backend/Dockerfile.prod`
- ✅ `backend/.env` (من `.env.production.example`)
- ✅ `deploy.sh`
- ✅ `health-check.sh`

---

## 🚀 **خطوات النشر**

### **الخطوة 1: الاتصال بالسيرفر**

```bash
ssh root@78.47.223.71
```

### **الخطوة 2: إيقاف Docker الحالي**

```bash
# إيقاف جميع containers
docker ps -a --filter "name=diwani" --format "{{.Names}}" | xargs -r docker stop
docker ps -a --filter "name=diwani" --format "{{.Names}}" | xargs -r docker rm

# أو إذا كان لديك docker-compose
cd /path/to/old/project
docker-compose down
```

### **الخطوة 3: إنشاء مجلد جديد**

```bash
mkdir -p /opt/diwani-platform
cd /opt/diwani-platform
```

### **الخطوة 4: رفع الملفات**

#### **الطريقة 1: استخدام SCP**

من جهازك المحلي:
```bash
# رفع جميع الملفات
scp -r diwani-platform/* root@78.47.223.71:/opt/diwani-platform/

# أو رفع مجلد محدد
scp -r diwani-platform/backend root@78.47.223.71:/opt/diwani-platform/
scp -r diwani-platform/docker root@78.47.223.71:/opt/diwani-platform/
scp diwani-platform/docker-compose.prod.yml root@78.47.223.71:/opt/diwani-platform/
scp diwani-platform/deploy.sh root@78.47.223.71:/opt/diwani-platform/
scp diwani-platform/health-check.sh root@78.47.223.71:/opt/diwani-platform/
```

#### **الطريقة 2: استخدام RSYNC (أفضل)**

من جهازك المحلي:
```bash
rsync -avz --progress \
  --exclude 'node_modules' \
  --exclude '.git' \
  --exclude '__pycache__' \
  --exclude '*.pyc' \
  diwani-platform/ root@78.47.223.71:/opt/diwani-platform/
```

#### **الطريقة 3: استخدام Git (إذا كان المشروع على Git)**

على السيرفر:
```bash
cd /opt/diwani-platform
git clone https://github.com/your-repo/diwani-platform.git .
```

### **الخطوة 5: إعداد ملف .env**

```bash
cd /opt/diwani-platform
cp .env.production.example backend/.env
nano backend/.env  # أو vi backend/.env
```

**قم بتعديل القيم التالية:**
- `SECRET_KEY` - مفتاح Django السري
- `POSTGRES_PASSWORD` - كلمة مرور قاعدة البيانات
- `REDIS_PASSWORD` - كلمة مرور Redis
- `TAP_SECRET_KEY` - مفتاح Tap Payment
- `TAP_PUBLIC_KEY` - مفتاح Tap Public
- `ALLOWED_HOSTS` - نطاقات المسموحة
- `EMAIL_HOST_PASSWORD` - كلمة مرور SendGrid
- `AWS_ACCESS_KEY_ID` - مفتاح AWS
- `AWS_SECRET_ACCESS_KEY` - مفتاح AWS السري
- `GOOGLE_MAPS_API_KEY` - مفتاح Google Maps

### **الخطوة 6: تشغيل سكريبت النشر**

```bash
cd /opt/diwani-platform
chmod +x deploy.sh
./deploy.sh
```

**السكريبت سيقوم بـ:**
1. ✅ التحقق من Docker
2. ✅ إيقاف Docker الحالي
3. ✅ التحقق من الملفات
4. ✅ بناء Docker images
5. ✅ تشغيل migrations
6. ✅ جمع static files
7. ✅ بدء الخدمات
8. ✅ التحقق من الصحة

### **الخطوة 7: التحقق من النشر**

```bash
# التحقق من حالة الخدمات
cd /opt/diwani-platform
./health-check.sh

# أو يدوياً
docker-compose -f docker-compose.prod.yml ps
docker-compose -f docker-compose.prod.yml logs -f
```

### **الخطوة 8: إعداد SSL (اختياري)**

```bash
# استخدام Let's Encrypt
apt-get update
apt-get install certbot python3-certbot-nginx

# الحصول على شهادة SSL
certbot --nginx -d yourdomain.com -d www.yourdomain.com

# الشهادات ستكون في:
# /etc/letsencrypt/live/yourdomain.com/fullchain.pem
# /etc/letsencrypt/live/yourdomain.com/privkey.pem

# نسخ الشهادات إلى مجلد المشروع
cp /etc/letsencrypt/live/yourdomain.com/fullchain.pem /opt/diwani-platform/docker/ssl/
cp /etc/letsencrypt/live/yourdomain.com/privkey.pem /opt/diwani-platform/docker/ssl/
```

---

## 🔍 **التحقق من النشر**

### **1. التحقق من الخدمات:**

```bash
# حالة جميع containers
docker-compose -f docker-compose.prod.yml ps

# لوجات Backend
docker-compose -f docker-compose.prod.yml logs backend

# لوجات Database
docker-compose -f docker-compose.prod.yml logs db

# لوجات جميع الخدمات
docker-compose -f docker-compose.prod.yml logs -f
```

### **2. التحقق من API:**

```bash
# Health Check
curl http://78.47.223.71/api/health/

# API Root
curl http://78.47.223.71/api/

# Admin
curl http://78.47.223.71/admin/
```

### **3. التحقق من قاعدة البيانات:**

```bash
docker exec -it diwani_db_prod psql -U diwani_user -d diwani_db
```

### **4. التحقق من Redis:**

```bash
docker exec -it diwani_redis_prod redis-cli ping
```

---

## 🛠️ **الأوامر المفيدة**

### **إدارة الخدمات:**

```bash
# إيقاف الخدمات
docker-compose -f docker-compose.prod.yml down

# بدء الخدمات
docker-compose -f docker-compose.prod.yml up -d

# إعادة تشغيل خدمة معينة
docker-compose -f docker-compose.prod.yml restart backend

# عرض اللوجات
docker-compose -f docker-compose.prod.yml logs -f backend

# تنفيذ أمر في container
docker-compose -f docker-compose.prod.yml exec backend python manage.py shell
```

### **Migrations:**

```bash
# إنشاء migrations
docker-compose -f docker-compose.prod.yml exec backend python manage.py makemigrations

# تطبيق migrations
docker-compose -f docker-compose.prod.yml exec backend python manage.py migrate

# إرجاع migration
docker-compose -f docker-compose.prod.yml exec backend python manage.py migrate app_name migration_number
```

### **Static Files:**

```bash
# جمع static files
docker-compose -f docker-compose.prod.yml exec backend python manage.py collectstatic --noinput
```

### **Backup:**

```bash
# Backup قاعدة البيانات
docker exec diwani_db_prod pg_dump -U diwani_user diwani_db > backup_$(date +%Y%m%d_%H%M%S).sql

# Restore قاعدة البيانات
docker exec -i diwani_db_prod psql -U diwani_user -d diwani_db < backup_file.sql
```

---

## 🔒 **الأمان**

### **1. Firewall:**

```bash
# فتح المنافذ المطلوبة
ufw allow 22/tcp    # SSH
ufw allow 80/tcp    # HTTP
ufw allow 443/tcp   # HTTPS
ufw enable
```

### **2. SSL/TLS:**

- استخدم Let's Encrypt للحصول على شهادة SSL مجانية
- قم بتحديث Nginx configuration لاستخدام HTTPS

### **3. Secrets:**

- لا ترفع ملف `.env` إلى Git
- استخدم قيم قوية لكلمات المرور
- قم بتغيير `SECRET_KEY` في الإنتاج

---

## 📊 **المراقبة**

### **1. Prometheus:**

- الوصول: `http://78.47.223.71:9090/`
- Metrics: `http://78.47.223.71/metrics`

### **2. Grafana:**

- الوصول: `http://78.47.223.71:3001/`
- Username: `admin`
- Password: `admin` (قم بتغييره!)

### **3. Logs:**

```bash
# جميع اللوجات
docker-compose -f docker-compose.prod.yml logs -f

# لوجات محددة
docker-compose -f docker-compose.prod.yml logs -f backend
docker-compose -f docker-compose.prod.yml logs -f celery_worker
```

---

## 🐛 **حل المشاكل**

### **المشكلة 1: Backend لا يبدأ**

```bash
# فحص اللوجات
docker-compose -f docker-compose.prod.yml logs backend

# التحقق من .env
docker-compose -f docker-compose.prod.yml exec backend env | grep DJANGO

# التحقق من Database connection
docker-compose -f docker-compose.prod.yml exec backend python manage.py dbshell
```

### **المشكلة 2: Database connection error**

```bash
# التحقق من Database
docker exec diwani_db_prod pg_isready -U diwani_user

# التحقق من credentials في .env
cat backend/.env | grep POSTGRES
```

### **المشكلة 3: Port already in use**

```bash
# البحث عن process يستخدم المنفذ
lsof -i :8000
lsof -i :5432
lsof -i :6379

# إيقاف process
kill -9 <PID>
```

### **المشكلة 4: Out of disk space**

```bash
# فحص المساحة
df -h

# تنظيف Docker
docker system prune -a
docker volume prune
```

---

## ✅ **التحقق النهائي**

بعد النشر، تأكد من:

- ✅ جميع containers تعمل
- ✅ API يعمل (`/api/health/`)
- ✅ Database متصل
- ✅ Redis يعمل
- ✅ Celery يعمل
- ✅ Static files متاحة
- ✅ SSL يعمل (إذا تم إعداده)
- ✅ Monitoring يعمل

---

## 📞 **الدعم**

إذا واجهت مشاكل:

1. راجع اللوجات: `docker-compose -f docker-compose.prod.yml logs`
2. شغل health check: `./health-check.sh`
3. راجع هذا الدليل

---

**تم إنشاء الدليل بواسطة:** Auto  
**التاريخ:** 2025-12-11  
**الحالة:** ✅ **جاهز للنشر**


