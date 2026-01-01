#!/bin/bash

echo "=================================================="
echo "Diwani Platform - Comprehensive System Check"
echo "=================================================="
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 1. Check WebP images in Nginx container
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "1. Checking WebP Images in Nginx Container"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
if docker exec diwani_nginx_prod ls -lh /usr/share/nginx/html/images/*.webp 2>/dev/null; then
    echo -e "${GREEN}✓ WebP images found in Nginx${NC}"
else
    echo -e "${RED}✗ WebP images NOT found in Nginx${NC}"
    echo "Checking PNG images instead..."
    docker exec diwani_nginx_prod ls -lh /usr/share/nginx/html/images/*.png 2>/dev/null || echo "No images found!"
fi
echo ""

# 2. Check preconnect in index.html
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "2. Checking Preconnect Headers in index.html"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
if docker exec diwani_nginx_prod cat /usr/share/nginx/html/index.html | grep -q "preconnect"; then
    echo -e "${GREEN}✓ Preconnect headers found${NC}"
    docker exec diwani_nginx_prod cat /usr/share/nginx/html/index.html | grep "preconnect"
else
    echo -e "${RED}✗ Preconnect headers NOT found${NC}"
fi
echo ""

# 3. Check fetchpriority in index.html
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "3. Checking fetchpriority Attribute"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
if docker exec diwani_nginx_prod cat /usr/share/nginx/html/static/js/main.*.js 2>/dev/null | grep -q "fetchpriority"; then
    echo -e "${GREEN}✓ fetchpriority found in JS bundle${NC}"
else
    echo -e "${YELLOW}⚠ fetchpriority not found (might be minified)${NC}"
fi
echo ""

# 4. Check robots.txt
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "4. Checking robots.txt"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
if docker exec diwani_nginx_prod cat /usr/share/nginx/html/robots.txt 2>/dev/null; then
    echo -e "${GREEN}✓ robots.txt exists${NC}"
else
    echo -e "${RED}✗ robots.txt NOT found${NC}"
fi
echo ""

# 5. Check n8n security
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "5. Checking n8n Security"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
if curl -s -I http://localhost:5678 2>/dev/null | head -n 1 | grep -q "200"; then
    echo -e "${RED}✗ CRITICAL: n8n is exposed on localhost:5678${NC}"
    echo "Action required: Secure with authentication or firewall"
else
    echo -e "${GREEN}✓ n8n appears protected or not accessible${NC}"
fi
echo ""

# 6. Check Grafana security
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "6. Checking Grafana Security"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
if curl -s -I http://localhost:3000 2>/dev/null | head -n 1 | grep -q "200\|302"; then
    echo -e "${YELLOW}⚠ Grafana is accessible on localhost:3000${NC}"
    echo "Ensure it's password protected"
else
    echo -e "${GREEN}✓ Grafana appears protected or not accessible${NC}"
fi
echo ""

# 7. Check Docker containers health
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "7. Docker Containers Health Status"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
docker ps --format "table {{.Names}}\t{{.Status}}" | grep diwani
echo ""

# 8. Check current JS bundle version
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "8. Current Frontend Bundle"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
docker exec diwani_nginx_prod ls -lh /usr/share/nginx/html/static/js/main.*.js 2>/dev/null | awk '{print $9}' | xargs -n 1 basename
echo ""

# 9. Check backend services.py location
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "9. Checking Backend Code Location"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
if [ -f "./diwani-platform/backend/apps/orders/services.py" ]; then
    echo -e "${GREEN}✓ Backend code found at: ./diwani-platform/backend/${NC}"
    echo "Lines of code: $(wc -l < ./diwani-platform/backend/apps/orders/services.py)"
else
    echo -e "${RED}✗ Backend code NOT found${NC}"
fi
echo ""

# 10. Summary
echo "=================================================="
echo "SUMMARY & RECOMMENDATIONS"
echo "=================================================="
echo ""
echo "Next Steps:"
echo "1. If WebP images are missing: Run image optimization script"
echo "2. If preconnect is missing: Rebuild frontend with latest code"
echo "3. If n8n/Grafana exposed: Configure firewall rules"
echo "4. Check live site: https://www.diwanico.com"
echo ""
