#!/bin/bash
# ===================================
# منصة ديواني - Production Deployment Script
# Diwani Platform - Production Deployment
# ===================================

set -e  # Exit on error

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
PROJECT_DIR="/opt/diwani-platform"
BACKUP_DIR="/opt/diwani-backups"
LOG_FILE="/var/log/diwani-deploy.log"

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}منصة ديواني - Production Deployment${NC}"
echo -e "${GREEN}========================================${NC}"

# ===================================
# 1. Check if running as root
# ===================================
if [ "$EUID" -ne 0 ]; then 
    echo -e "${RED}❌ يجب تشغيل السكريبت كـ root${NC}"
    exit 1
fi

# ===================================
# 2. Create directories
# ===================================
echo -e "${YELLOW}📁 إنشاء المجلدات...${NC}"
mkdir -p $PROJECT_DIR
mkdir -p $BACKUP_DIR
mkdir -p $PROJECT_DIR/logs
mkdir -p $PROJECT_DIR/backups/postgres
mkdir -p $PROJECT_DIR/backups/wal
mkdir -p $PROJECT_DIR/docker/ssl

# ===================================
# 3. Stop existing Docker containers
# ===================================
echo -e "${YELLOW}🛑 إيقاف Docker الحالي...${NC}"
cd $PROJECT_DIR 2>/dev/null || true
if [ -f "docker-compose.yml" ] || [ -f "docker-compose.prod.yml" ]; then
    docker-compose down 2>/dev/null || true
    docker-compose -f docker-compose.prod.yml down 2>/dev/null || true
fi

# Stop all containers with diwani in name
docker ps -a --filter "name=diwani" --format "{{.Names}}" | xargs -r docker stop 2>/dev/null || true
docker ps -a --filter "name=diwani" --format "{{.Names}}" | xargs -r docker rm 2>/dev/null || true

echo -e "${GREEN}✅ تم إيقاف Docker${NC}"

# ===================================
# 4. Check Docker and Docker Compose
# ===================================
echo -e "${YELLOW}🔍 التحقق من Docker...${NC}"
if ! command -v docker &> /dev/null; then
    echo -e "${RED}❌ Docker غير مثبت${NC}"
    exit 1
fi

if ! command -v docker-compose &> /dev/null && ! docker compose version &> /dev/null; then
    echo -e "${RED}❌ Docker Compose غير مثبت${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Docker جاهز${NC}"

# ===================================
# 5. Check disk space
# ===================================
echo -e "${YELLOW}💾 التحقق من المساحة المتاحة...${NC}"
AVAILABLE_SPACE=$(df -BG $PROJECT_DIR | tail -1 | awk '{print $4}' | sed 's/G//')
if [ "$AVAILABLE_SPACE" -lt 10 ]; then
    echo -e "${RED}❌ مساحة غير كافية (أقل من 10GB)${NC}"
    exit 1
fi
echo -e "${GREEN}✅ المساحة المتاحة: ${AVAILABLE_SPACE}GB${NC}"

# ===================================
# 6. Check if files are already uploaded
# ===================================
echo -e "${YELLOW}📤 التحقق من الملفات...${NC}"
if [ ! -f "docker-compose.prod.yml" ] && [ ! -f "backend/Dockerfile.prod" ]; then
    echo -e "${YELLOW}⚠️  الملفات غير موجودة. يجب رفع الملفات من جهازك المحلي:${NC}"
    echo -e "${YELLOW}   من جهازك المحلي (Windows PowerShell):${NC}"
    echo -e "${YELLOW}   scp -i \"C:\\Users\\sabri\\.ssh\\diwani_key\" -r diwani-platform/* fathi@34.166.88.245:$PROJECT_DIR/${NC}"
    echo -e "${YELLOW}   أو${NC}"
    echo -e "${YELLOW}   rsync -avz -e \"ssh -i C:\\Users\\sabri\\.ssh\\diwani_key\" --progress diwani-platform/ fathi@34.166.88.245:$PROJECT_DIR/${NC}"
    echo ""
    read -p "اضغط Enter بعد رفع الملفات..."
fi

# ===================================
# 7. Verify required files
# ===================================
echo -e "${YELLOW}🔍 التحقق من الملفات المطلوبة...${NC}"
cd $PROJECT_DIR

REQUIRED_FILES=(
    "docker-compose.prod.yml"
    "backend/Dockerfile.prod"
    "backend/.env"
    "backend/config/settings/production.py"
    "docker/nginx.prod.conf"
)

# Check if .env exists, if not create it
if [ ! -f "backend/.env" ]; then
    echo -e "${YELLOW}📝 إنشاء backend/.env...${NC}"
    mkdir -p backend
    cat > backend/.env << 'ENVEOF'
DEBUG=False
SECRET_KEY=CHANGE-THIS-SECRET-KEY-IN-PRODUCTION-MUST-BE-RANDOM-AND-SECURE-32-CHARS-MIN
ALLOWED_HOSTS=78.47.223.71
POSTGRES_DB=diwani_db
POSTGRES_USER=diwani_user
POSTGRES_PASSWORD=CHANGE-THIS-DATABASE-PASSWORD
REDIS_PASSWORD=CHANGE-THIS-REDIS-PASSWORD
TAP_SECRET_KEY=sk_live_YOUR_TAP_SECRET_KEY
TAP_PUBLIC_KEY=pk_live_YOUR_TAP_PUBLIC_KEY
TAP_MERCHANT_ID=YOUR_MERCHANT_ID
EMAIL_HOST=smtp.sendgrid.net
EMAIL_PORT=587
EMAIL_USE_TLS=True
EMAIL_HOST_USER=apikey
EMAIL_HOST_PASSWORD=YOUR_SENDGRID_API_KEY
DEFAULT_FROM_EMAIL=noreply@diwani.sa
USE_S3=False
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
AWS_STORAGE_BUCKET_NAME=
GOOGLE_MAPS_API_KEY=YOUR_GOOGLE_MAPS_API_KEY
SENTRY_DSN=
SENTRY_ENVIRONMENT=production
GUNICORN_WORKERS=4
GUNICORN_THREADS=2
FLOWER_USER=admin
FLOWER_PASSWORD=CHANGE-THIS-FLOWER-PASSWORD
GRAFANA_USER=admin
GRAFANA_PASSWORD=CHANGE-THIS-GRAFANA-PASSWORD
ELASTICSEARCH_PASSWORD=CHANGE-THIS-ELASTICSEARCH-PASSWORD
DOMAIN=yourdomain.com
ENVEOF
    echo -e "${YELLOW}⚠️  تم إنشاء backend/.env - يجب تعديل القيم!${NC}"
    echo -e "${YELLOW}   nano backend/.env${NC}"
fi

for file in "${REQUIRED_FILES[@]}"; do
    if [ ! -f "$file" ]; then
        echo -e "${RED}❌ ملف مفقود: $file${NC}"
        exit 1
    fi
done

echo -e "${GREEN}✅ جميع الملفات موجودة${NC}"

# ===================================
# 8. Set permissions
# ===================================
echo -e "${YELLOW}🔐 تعيين الصلاحيات...${NC}"
chmod +x $PROJECT_DIR/deploy.sh
chmod 600 $PROJECT_DIR/backend/.env
chown -R root:root $PROJECT_DIR

# ===================================
# 9. Build Docker images
# ===================================
echo -e "${YELLOW}🏗️  بناء Docker images...${NC}"
cd $PROJECT_DIR
docker-compose -f docker-compose.prod.yml build --no-cache

if [ $? -ne 0 ]; then
    echo -e "${RED}❌ فشل بناء Docker images${NC}"
    exit 1
fi

echo -e "${GREEN}✅ تم بناء Docker images${NC}"

# ===================================
# 10. Run migrations
# ===================================
echo -e "${YELLOW}🗄️  تشغيل migrations...${NC}"
docker-compose -f docker-compose.prod.yml run --rm backend python manage.py migrate --noinput

if [ $? -ne 0 ]; then
    echo -e "${RED}❌ فشل migrations${NC}"
    exit 1
fi

echo -e "${GREEN}✅ تم تشغيل migrations${NC}"

# ===================================
# 11. Collect static files
# ===================================
echo -e "${YELLOW}📦 جمع static files...${NC}"
docker-compose -f docker-compose.prod.yml run --rm backend python manage.py collectstatic --noinput

if [ $? -ne 0 ]; then
    echo -e "${RED}❌ فشل جمع static files${NC}"
    exit 1
fi

echo -e "${GREEN}✅ تم جمع static files${NC}"

# ===================================
# 12. Start services
# ===================================
echo -e "${YELLOW}🚀 بدء الخدمات...${NC}"
docker-compose -f docker-compose.prod.yml up -d

if [ $? -ne 0 ]; then
    echo -e "${RED}❌ فشل بدء الخدمات${NC}"
    exit 1
fi

echo -e "${GREEN}✅ تم بدء الخدمات${NC}"

# ===================================
# 13. Wait for services to be healthy
# ===================================
echo -e "${YELLOW}⏳ انتظار الخدمات...${NC}"
sleep 10

# Check backend health
for i in {1..30}; do
    if curl -f http://localhost:8000/api/health/ &> /dev/null; then
        echo -e "${GREEN}✅ Backend جاهز${NC}"
        break
    fi
    if [ $i -eq 30 ]; then
        echo -e "${RED}❌ Backend لم يبدأ${NC}"
        docker-compose -f docker-compose.prod.yml logs backend
        exit 1
    fi
    sleep 2
done

# ===================================
# 14. Display status
# ===================================
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}✅ النشر مكتمل!${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo -e "${YELLOW}📊 حالة الخدمات:${NC}"
docker-compose -f docker-compose.prod.yml ps

echo ""
echo -e "${YELLOW}🌐 الروابط:${NC}"
echo -e "   - API: http://34.166.88.245/api/"
echo -e "   - Admin: http://34.166.88.245/admin/"
echo -e "   - Health: http://34.166.88.245/api/health/"
echo -e "   - Prometheus: http://34.166.88.245:9090/"
echo -e "   - Grafana: http://34.166.88.245:3001/"

echo ""
echo -e "${YELLOW}📝 الأوامر المفيدة:${NC}"
echo -e "   - عرض اللوجات: docker-compose -f docker-compose.prod.yml logs -f"
echo -e "   - إيقاف الخدمات: docker-compose -f docker-compose.prod.yml down"
echo -e "   - إعادة التشغيل: docker-compose -f docker-compose.prod.yml restart"
echo -e "   - عرض الحالة: docker-compose -f docker-compose.prod.yml ps"

echo ""
echo -e "${GREEN}✅ تم النشر بنجاح!${NC}"

