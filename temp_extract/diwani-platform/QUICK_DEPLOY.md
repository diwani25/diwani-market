# 🚀 دليل النشر السريع
## Quick Deployment Guide

**السيرفر:** 78.47.223.71  
**المجلد:** `/opt/diwani-platform`

---

## ⚡ **خطوات سريعة**

### **1. على جهازك المحلي:**

```bash
# رفع الملفات إلى السيرفر
rsync -avz --progress \
  --exclude 'node_modules' \
  --exclude '.git' \
  --exclude '__pycache__' \
  --exclude '*.pyc' \
  diwani-platform/ root@78.47.223.71:/opt/diwani-platform/
```

### **2. على السيرفر:**

```bash
# الاتصال
ssh root@78.47.223.71

# الانتقال للمجلد
cd /opt/diwani-platform

# إعداد ملف .env
cp .env.production.example backend/.env
nano backend/.env  # عدل القيم المطلوبة

# تشغيل النشر
chmod +x deploy.sh
./deploy.sh
```

### **3. التحقق:**

```bash
# Health Check
./health-check.sh

# أو يدوياً
curl http://localhost:8000/api/health/
```

---

## 📋 **ملفات مهمة**

- ✅ `deploy.sh` - سكريبت النشر التلقائي
- ✅ `health-check.sh` - فحص صحة الخدمات
- ✅ `docker-compose.prod.yml` - إعدادات Production
- ✅ `.env.production.example` - مثال لملف البيئة
- ✅ `DEPLOYMENT_GUIDE.md` - دليل شامل

---

## ⚠️ **قبل النشر**

1. ✅ تأكد من تعديل `backend/.env` بالقيم الصحيحة
2. ✅ تأكد من وجود مساحة كافية (10GB+)
3. ✅ تأكد من إيقاف Docker القديم

---

**جاهز للنشر!** 🎯


