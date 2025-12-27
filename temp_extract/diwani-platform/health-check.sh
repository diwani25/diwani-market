#!/bin/bash
# ===================================
# منصة ديواني - Health Check Script
# Diwani Platform - Health Check
# ===================================

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

PROJECT_DIR="/opt/diwani-platform"
cd $PROJECT_DIR

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}منصة ديواني - Health Check${NC}"
echo -e "${GREEN}========================================${NC}"

# ===================================
# 1. Check Docker containers
# ===================================
echo -e "${YELLOW}🐳 التحقق من Docker containers...${NC}"
CONTAINERS=(
    "diwani_db_prod"
    "diwani_redis_prod"
    "diwani_backend_prod"
    "diwani_celery_worker_prod"
    "diwani_celery_beat_prod"
    "diwani_nginx_prod"
)

ALL_HEALTHY=true
for container in "${CONTAINERS[@]}"; do
    if docker ps --format "{{.Names}}" | grep -q "^${container}$"; then
        STATUS=$(docker inspect --format='{{.State.Status}}' $container)
        if [ "$STATUS" = "running" ]; then
            echo -e "${GREEN}✅ $container: $STATUS${NC}"
        else
            echo -e "${RED}❌ $container: $STATUS${NC}"
            ALL_HEALTHY=false
        fi
    else
        echo -e "${RED}❌ $container: غير موجود${NC}"
        ALL_HEALTHY=false
    fi
done

# ===================================
# 2. Check database
# ===================================
echo -e "${YELLOW}🗄️  التحقق من قاعدة البيانات...${NC}"
if docker exec diwani_db_prod pg_isready -U diwani_user -d diwani_db &> /dev/null; then
    echo -e "${GREEN}✅ Database: جاهز${NC}"
else
    echo -e "${RED}❌ Database: غير جاهز${NC}"
    ALL_HEALTHY=false
fi

# ===================================
# 3. Check Redis
# ===================================
echo -e "${YELLOW}🔴 التحقق من Redis...${NC}"
if docker exec diwani_redis_prod redis-cli -a "${REDIS_PASSWORD:-}" ping &> /dev/null 2>&1 || docker exec diwani_redis_prod redis-cli ping &> /dev/null; then
    echo -e "${GREEN}✅ Redis: جاهز${NC}"
else
    echo -e "${RED}❌ Redis: غير جاهز${NC}"
    ALL_HEALTHY=false
fi

# ===================================
# 4. Check backend API
# ===================================
echo -e "${YELLOW}🌐 التحقق من Backend API...${NC}"
if curl -f -H 'Host: www.diwani-ai.com' http://localhost/api/health/ &> /dev/null; then
    echo -e "${GREEN}✅ Backend API: جاهز${NC}"
    
    # Get health details
    HEALTH_RESPONSE=$(curl -s -H 'Host: www.diwani-ai.com' http://localhost/api/health/)
    echo -e "${YELLOW}   Response: $HEALTH_RESPONSE${NC}"
else
    echo -e "${RED}❌ Backend API: غير جاهز${NC}"
    ALL_HEALTHY=false
fi

# ===================================
# 5. Check Nginx
# ===================================
echo -e "${YELLOW}🌐 التحقق من Nginx...${NC}"
if curl -f http://localhost/ &> /dev/null; then
    echo -e "${GREEN}✅ Nginx: جاهز${NC}"
else
    echo -e "${RED}❌ Nginx: غير جاهز${NC}"
    ALL_HEALTHY=false
fi

# ===================================
# 6. Check Celery
# ===================================
echo -e "${YELLOW}⚙️  التحقق من Celery...${NC}"
if docker exec diwani_celery_worker_prod celery -A config inspect ping &> /dev/null; then
    echo -e "${GREEN}✅ Celery Worker: جاهز${NC}"
else
    echo -e "${RED}❌ Celery Worker: غير جاهز${NC}"
    ALL_HEALTHY=false
fi

# ===================================
# 7. Check disk space
# ===================================
echo -e "${YELLOW}💾 التحقق من المساحة...${NC}"
DISK_USAGE=$(df -h $PROJECT_DIR | tail -1 | awk '{print $5}' | sed 's/%//')
if [ "$DISK_USAGE" -lt 90 ]; then
    echo -e "${GREEN}✅ Disk Usage: ${DISK_USAGE}%${NC}"
else
    echo -e "${RED}❌ Disk Usage: ${DISK_USAGE}% (عالية)${NC}"
    ALL_HEALTHY=false
fi

# ===================================
# 8. Check memory
# ===================================
echo -e "${YELLOW}🧠 التحقق من الذاكرة...${NC}"
MEM_USAGE=$(free | grep Mem | awk '{printf "%.0f", $3/$2 * 100}')
if [ "$MEM_USAGE" -lt 90 ]; then
    echo -e "${GREEN}✅ Memory Usage: ${MEM_USAGE}%${NC}"
else
    echo -e "${RED}❌ Memory Usage: ${MEM_USAGE}% (عالية)${NC}"
    ALL_HEALTHY=false
fi

# ===================================
# 9. Summary
# ===================================
echo ""
echo -e "${GREEN}========================================${NC}"
if [ "$ALL_HEALTHY" = true ]; then
    echo -e "${GREEN}✅ جميع الخدمات تعمل بشكل صحيح${NC}"
    exit 0
else
    echo -e "${RED}❌ بعض الخدمات لا تعمل بشكل صحيح${NC}"
    echo -e "${YELLOW}📝 راجع اللوجات:${NC}"
    echo -e "   docker-compose -f docker-compose.prod.yml logs"
    exit 1
fi

