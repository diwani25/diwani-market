#!/bin/bash
# Comprehensive Frontend Deployment Script
# Uploads all fixed files and rebuilds

echo "=== Diwani Frontend Deployment ==="
echo "Uploading fixed files..."

# Define common paths
REMOTE_PATH="fathi@34.166.88.245:~/market/market/diwani-platform/frontend/src/components/"
SSH_KEY="C:\Users\sabri\.ssh\diwani_key"

# 1. Main Components
scp -i "$SSH_KEY" \
  "c:\boot diwani\market\frontend\src\components\HomePage.js" \
  "$REMOTE_PATH"

# 2. Admin Components
scp -i "$SSH_KEY" \
  "c:\boot diwani\market\frontend\src\components\admin\AdminUsersPage.js" \
  "c:\boot diwani\market\frontend\src\components\admin\AdminOrdersPage.js" \
  "c:\boot diwani\market\frontend\src\components\admin\AdminDashboard.js" \
  "c:\boot diwani\market\frontend\src\components\admin\AdminVendorsPage.js" \
  "${REMOTE_PATH}admin/"

# 3. Specific Component Categories
scp -i "$SSH_KEY" \
  "c:\boot diwani\market\frontend\src\components\product\ProductDetail.js" \
  "${REMOTE_PATH}product/"

scp -i "$SSH_KEY" \
  "c:\boot diwani\market\frontend\src\components\chat\ChatPage.js" \
  "${REMOTE_PATH}chat/"

scp -i "$SSH_KEY" \
  "c:\boot diwani\market\frontend\src\components\supplier\SupplierDashboard.js" \
  "${REMOTE_PATH}supplier/"

echo "Building frontend..."
# Run build inside a temporary node container with proper UTF-8 locale
ssh -i "$SSH_KEY" fathi@34.166.88.245 "cd ~/market/market/diwani-platform/frontend && docker run --rm -v \$(pwd):/work -w /work -e LANG=C.UTF-8 -e LC_ALL=C.UTF-8 node:20 sh -c 'npm install && npm run build'"

echo "Syncing build artifacts to Nginx container..."
ssh -i "$SSH_KEY" fathi@34.166.88.245 "docker cp ~/market/market/diwani-platform/frontend/build/. diwani_nginx_prod:/usr/share/nginx/html/"

echo "Restarting Nginx..."
ssh -i "$SSH_KEY" fathi@34.166.88.245 "docker restart diwani_nginx_prod"

echo "=== Deployment Complete ==="
