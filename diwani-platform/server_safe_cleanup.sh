#!/bin/bash
# ===================================
# سكريبت تنظيف آمن على السيرفر
# Safe Server Cleanup Script
# ===================================
# 
# الاستخدام:
#   bash server_safe_cleanup.sh
#
# ملاحظة: هذا السكريبت يعمل بحذر شديد ويأخذ نسخ احتياطية
# ===================================

set -e  # إيقاف عند أي خطأ

# الألوان
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# المتغيرات
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/opt/backups/pre_cleanup_${TIMESTAMP}"
PLATFORM_DIR="/opt/diwani-platform"

echo -e "${BLUE}====================================${NC}"
echo -e "${BLUE}بدء عملية التنظيف الآمن${NC}"
echo -e "${BLUE}Safe Cleanup Process Starting${NC}"
echo -e "${BLUE}====================================${NC}"
echo ""

# ===================================
# المرحلة 1: فحص الوضع الحالي
# ===================================
echo -e "${YELLOW}[1/7] فحص الوضع الحالي...${NC}"

cd ${PLATFORM_DIR}

echo "حالة الحاويات الحالية:"
docker ps -a | grep diwani || echo "لا توجد حاويات diwani"

echo ""
echo "المساحة المتاحة:"
df -h /opt

echo ""
echo "بنية المجلدات الحالية:"
ls -la ${PLATFORM_DIR}

# ===================================
# المرحلة 2: نسخة احتياطية كاملة
# ===================================
echo ""
echo -e "${YELLOW}[2/7] إنشاء نسخة احتياطية كاملة...${NC}"

mkdir -p ${BACKUP_DIR}

# نسخ احتياطي لقاعدة البيانات
echo "نسخ احتياطي لقاعدة البيانات..."
docker exec diwani_db_prod pg_dump -U diwani_user diwani_db > ${BACKUP_DIR}/database_backup.sql || echo "تحذير: فشل النسخ الاحتياطي للقاعدة"

# نسخ احتياطي للملفات
echo "نسخ احتياطي للملفات..."
cp -r ${PLATFORM_DIR}/backend ${BACKUP_DIR}/backend_backup || true
cp -r ${PLATFORM_DIR}/docker ${BACKUP_DIR}/docker_backup || true
cp ${PLATFORM_DIR}/docker-compose.prod.yml ${BACKUP_DIR}/docker-compose.prod.yml.backup || true
cp ${PLATFORM_DIR}/backend/.env ${BACKUP_DIR}/backend_env.backup || true

# نسخ احتياطي للـ volumes
echo "نسخ احتياطي للـ volumes..."
docker run --rm -v diwani-platform_media_volume:/data -v ${BACKUP_DIR}:/backup alpine tar czf /backup/media_volume.tar.gz -C /data . || true
docker run --rm -v diwani-platform_static_volume:/data -v ${BACKUP_DIR}:/backup alpine tar czf /backup/static_volume.tar.gz -C /data . || true

echo -e "${GREEN}✓ النسخة الاحتياطية محفوظة في: ${BACKUP_DIR}${NC}"

# ===================================
# المرحلة 3: فحص Frontend الحالي
# ===================================
echo ""
echo -e "${YELLOW}[3/7] فحص Frontend الحالي...${NC}"

if [ -d "${PLATFORM_DIR}/frontend" ]; then
    echo "مجلد frontend موجود"
    ls -la ${PLATFORM_DIR}/frontend/
    
    if [ -d "${PLATFORM_DIR}/frontend/build" ]; then
        echo -e "${YELLOW}تحذير: مجلد build موجود (قد يكون قديم)${NC}"
        ls -la ${PLATFORM_DIR}/frontend/build/
    else
        echo "مجلد build غير موجود"
    fi
    
    if [ -d "${PLATFORM_DIR}/frontend/src" ]; then
        echo "مجلد src موجود"
    else
        echo -e "${RED}تحذير: مجلد src غير موجود!${NC}"
    fi
else
    echo -e "${RED}تحذير: مجلد frontend غير موجود!${NC}"
fi

# ===================================
# المرحلة 4: التوقف المؤقت للمراجعة
# ===================================
echo ""
echo -e "${BLUE}====================================${NC}"
echo -e "${YELLOW}توقف مؤقت للمراجعة${NC}"
echo -e "${BLUE}====================================${NC}"
echo ""
echo "تم إنشاء نسخة احتياطية كاملة في:"
echo "${BACKUP_DIR}"
echo ""
echo -e "${YELLOW}الخطوات التالية ستقوم بـ:${NC}"
echo "1. حذف مجلد frontend/build القديم (إن وجد)"
echo "2. بناء Frontend جديد من src"
echo "3. إعادة بناء الحاويات"
echo ""
echo -e "${RED}هل تريد المتابعة؟ (yes/no)${NC}"
read -p "الإجابة: " CONTINUE

if [ "$CONTINUE" != "yes" ]; then
    echo -e "${YELLOW}تم إلغاء العملية${NC}"
    echo "النسخة الاحتياطية محفوظة في: ${BACKUP_DIR}"
    exit 0
fi

# ===================================
# المرحلة 5: تنظيف Frontend القديم
# ===================================
echo ""
echo -e "${YELLOW}[4/7] تنظيف Frontend القديم...${NC}"

if [ -d "${PLATFORM_DIR}/frontend/build" ]; then
    echo "حذف مجلد build القديم..."
    rm -rf ${PLATFORM_DIR}/frontend/build
    echo -e "${GREEN}✓ تم حذف build القديم${NC}"
else
    echo "لا يوجد build قديم للحذف"
fi

# ===================================
# المرحلة 6: بناء Frontend جديد
# ===================================
echo ""
echo -e "${YELLOW}[5/7] بناء Frontend جديد...${NC}"

cd ${PLATFORM_DIR}/frontend

# التحقق من وجود package.json
if [ ! -f "package.json" ]; then
    echo -e "${RED}خطأ: package.json غير موجود!${NC}"
    echo "يجب رفع ملفات Frontend أولاً"
    exit 1
fi

# تثبيت المكتبات
echo "تثبيت المكتبات..."
npm install --legacy-peer-deps

# بناء المشروع
echo "بناء المشروع..."
npm run build

if [ -d "build" ]; then
    echo -e "${GREEN}✓ تم بناء Frontend بنجاح${NC}"
    echo "محتويات build:"
    ls -la build/
else
    echo -e "${RED}خطأ: فشل بناء Frontend!${NC}"
    exit 1
fi

# ===================================
# المرحلة 7: إعادة بناء الحاويات
# ===================================
echo ""
echo -e "${YELLOW}[6/7] إعادة بناء الحاويات...${NC}"

cd ${PLATFORM_DIR}

# إيقاف الحاويات
echo "إيقاف الحاويات..."
docker compose -f docker-compose.prod.yml down

# إعادة البناء
echo "إعادة بناء الحاويات..."
docker compose -f docker-compose.prod.yml build --no-cache nginx backend

# تشغيل الحاويات
echo "تشغيل الحاويات..."
docker compose -f docker-compose.prod.yml up -d

# ===================================
# المرحلة 8: التحقق من النتائج
# ===================================
echo ""
echo -e "${YELLOW}[7/7] التحقق من النتائج...${NC}"

echo "انتظار 30 ثانية لبدء الحاويات..."
sleep 30

echo ""
echo "حالة الحاويات:"
docker ps | grep diwani

echo ""
echo "اختبار الموقع:"
curl -k -I https://localhost | head -5

echo ""
echo -e "${BLUE}====================================${NC}"
echo -e "${GREEN}اكتملت عملية التنظيف والبناء${NC}"
echo -e "${BLUE}====================================${NC}"
echo ""
echo "النسخة الاحتياطية محفوظة في: ${BACKUP_DIR}"
echo ""
echo "الخطوات التالية:"
echo "1. افتح المتصفح واختبر https://www.diwanico.com"
echo "2. تحقق من أن الواجهة الحديثة تظهر بشكل صحيح"
echo "3. اختبر تسجيل الدخول والوظائف الأساسية"
echo ""
echo "في حالة وجود مشاكل، يمكن الاستعادة من:"
echo "${BACKUP_DIR}"
