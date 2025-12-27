#!/bin/bash
set -e

PROJECT_DIR=~/diwani-platform
cd $PROJECT_DIR

echo "🔍 Checking for extracted 'market' folder in $PROJECT_DIR..."

if [ -d "market" ]; then
    echo "✅ Found 'market' folder. Starting surgical replacement..."
    
    TIMESTAMP=$(date +%Y%m%d%H%M%S)
    
    # 1. Backend Swap
    if [ -d "backend" ]; then
        echo "📦 Backing up old backend..."
        mv backend backend_OLD_$TIMESTAMP
        
        # Restore .env if exists
        if [ -f "backend_OLD_$TIMESTAMP/.env" ]; then
            echo "🔑 Preserving backend .env..."
            cp backend_OLD_$TIMESTAMP/.env market/backend/.env
        fi
    fi
    echo "🔄 Moving new backend..."
    mv market/backend backend

    # 2. Frontend Swap
    if [ -d "frontend" ]; then
        echo "📦 Backing up old frontend..."
        mv frontend frontend_OLD_$TIMESTAMP
        
        # Restore .env if exists
        if [ -f "frontend_OLD_$TIMESTAMP/.env" ]; then
             echo "🔑 Preserving frontend .env..."
            cp frontend_OLD_$TIMESTAMP/.env market/frontend/.env
        fi
    fi
    echo "🔄 Moving new frontend..."
    mv market/frontend frontend

    # 3. Docker Config Swap
    if [ -d "docker" ]; then
        echo "📦 Backing up old docker config..."
        mv docker docker_OLD_$TIMESTAMP
    fi
    echo "🔄 Moving new docker config..."
    mv market/docker docker

    # 4. Root Files Swap
    echo "📄 Updating root configuration files..."
    cp market/docker-compose*.yml . 2>/dev/null || true
    cp market/Makefile . 2>/dev/null || true
    
    # 5. Cleanup
    echo "🧹 Removing empty 'market' folder..."
    rm -rf market

    # 6. Restart
    echo "🚀 Restarting containers with new build..."
    docker compose down
    docker compose up -d --build

    echo "✅ Deployment Update Complete!"
    docker ps

else
    echo "⚠️  'market' subfolder NOT found."
    echo "   Current contents:"
    ls -F
    echo "   Use 'unzip' manually if zip is not extracted yet, or check if unzip merged files directly."
fi
