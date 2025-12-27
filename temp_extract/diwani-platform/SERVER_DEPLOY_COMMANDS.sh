#!/bin/bash
# ===================================
# أوامر النشر المباشرة للسيرفر
# ===================================

# 1. إيقاف Docker القديم
echo "🛑 إيقاف Docker القديم..."
docker ps -a --filter "name=diwani" --format "{{.Names}}" | xargs -r docker stop 2>/dev/null || true
docker ps -a --filter "name=diwani" --format "{{.Names}}" | xargs -r docker rm 2>/dev/null || true

# 2. إنشاء المجلد
echo "📁 إنشاء المجلد..."
mkdir -p /opt/diwani-platform
cd /opt/diwani-platform

# 3. التحقق من الملفات
echo "🔍 التحقق من الملفات..."
if [ ! -f "docker-compose.prod.yml" ]; then
    echo "❌ docker-compose.prod.yml غير موجود"
    exit 1
fi

if [ ! -f "backend/Dockerfile.prod" ]; then
    echo "❌ backend/Dockerfile.prod غير موجود"
    exit 1
fi

# 4. إنشاء .env إذا لم يكن موجوداً
if [ ! -f "backend/.env" ]; then
    echo "📝 إنشاء backend/.env..."
    mkdir -p backend
    cat > backend/.env << 'ENVEOF'
DEBUG=False
SECRET_KEY=CHANGE-THIS-SECRET-KEY-IN-PRODUCTION-MUST-BE-RANDOM-AND-SECURE
ALLOWED_HOSTS=34.166.88.245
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
    echo "⚠️  تم إنشاء backend/.env - يجب تعديل القيم!"
    echo "   nano backend/.env"
fi

# 5. تعيين الصلاحيات
echo "🔐 تعيين الصلاحيات..."
chmod +x deploy.sh 2>/dev/null || true
chmod +x health-check.sh 2>/dev/null || true
chmod 600 backend/.env

# 6. بناء Docker images
echo "🏗️  بناء Docker images..."
docker-compose -f docker-compose.prod.yml build --no-cache

# 7. تشغيل migrations
echo "🗄️  تشغيل migrations..."
docker-compose -f docker-compose.prod.yml run --rm backend python manage.py migrate --noinput

# 8. جمع static files
echo "📦 جمع static files..."
docker-compose -f docker-compose.prod.yml run --rm backend python manage.py collectstatic --noinput

# 9. بدء الخدمات
echo "🚀 بدء الخدمات..."
docker-compose -f docker-compose.prod.yml up -d

# 10. انتظار الخدمات
echo "⏳ انتظار الخدمات..."
sleep 15

# 11. التحقق من الصحة
echo "🔍 التحقق من الصحة..."
for i in {1..30}; do
    if curl -f http://localhost:8000/api/health/ &> /dev/null; then
        echo "✅ Backend جاهز!"
        break
    fi
    if [ $i -eq 30 ]; then
        echo "❌ Backend لم يبدأ - راجع اللوجات:"
        docker-compose -f docker-compose.prod.yml logs backend
        exit 1
    fi
    sleep 2
done

# 12. عرض الحالة
echo ""
echo "=========================================="
echo "✅ النشر مكتمل!"
echo "=========================================="
echo ""
docker-compose -f docker-compose.prod.yml ps
echo ""
echo "🌐 الروابط:"
echo "   - API: http://34.166.88.245/api/"
echo "   - Health: http://34.166.88.245/api/health/"


