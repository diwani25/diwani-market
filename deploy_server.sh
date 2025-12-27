#!/bin/bash
set -e

# Configuration
PROJECT_ROOT="/root/diwani-platform" 
BACKUP_ROOT="/root/backups/diwani"
DATE=$(date +%Y%m%d-%H%M)
BACKUP_DIR="$BACKUP_ROOT/$DATE"

echo "🚀 Starting Diwani Platform Deployment..."

# 1. Backup Existing Version
if [ -d "$PROJECT_ROOT" ]; then
    echo "📦 Backing up existing deployment to $BACKUP_DIR..."
    mkdir -p "$BACKUP_DIR"
    
    # Backup important secrets first
    if [ -f "$PROJECT_ROOT/backend/.env" ]; then
        cp "$PROJECT_ROOT/backend/.env" "$BACKUP_DIR/.env.backend.backup"
    fi
    if [ -f "$PROJECT_ROOT/frontend/.env" ]; then
        cp "$PROJECT_ROOT/frontend/.env" "$BACKUP_DIR/.env.frontend.backup"
    fi
    if [ -d "$PROJECT_ROOT/backend/media" ]; then
       echo "   Skipping media files in main backup (too large), preserving separately..."
    fi
    
    # Move current folder to backup (quickest way to clear)
    # We copy instead of move to reduce downtime risk if copy fails, 
    # but for full replace, moving and keeping is safer for clean state.
    # We will rsync to backup.
    rsync -av --exclude 'media' --exclude 'locales' "$PROJECT_ROOT/" "$BACKUP_DIR/source/"
else
    echo "⚠️ No existing installation found at $PROJECT_ROOT. First time deploy?"
fi

# 2. Extract New Version
echo "📂 Extracting new version..."
# Assuming zip is passed as argument or exists in current dir
ZIP_FILE=$1

if [ -z "$ZIP_FILE" ]; then
    # find latest zip
    ZIP_FILE=$(ls -t *.zip | head -1)
fi

if [ -z "$ZIP_FILE" ]; then
    echo "❌ No zip file found! format: ./deploy_server.sh filename.zip"
    exit 1
fi

unzip -o "$ZIP_FILE" -d temp_extract

# 3. Restore Secrets & Media
echo "🔐 Restoring configuration and media..."
mkdir -p "$PROJECT_ROOT"

# Move extracted files to project root (handling if zip had a parent folder or not)
# Our PS1 script puts contents at root of zip, so temp_extract/diwani-platform exists
cp -r temp_extract/* "$PROJECT_ROOT/" || cp -r temp_extract/.* "$PROJECT_ROOT/" 2>/dev/null || true

# Restore .env if it was backed up and new one doesn't exist or we want to keep old
if [ -f "$BACKUP_DIR/.env.backend.backup" ]; then
    echo "   Restoring backend .env..."
    cp "$BACKUP_DIR/.env.backend.backup" "$PROJECT_ROOT/diwani-platform/backend/.env"
else
    echo "⚠️  WARNING: No previous backend .env found. Make sure to configure it!"
fi

# 4. Clean Docker Build
echo "🐳 Rebuilding Docker containers..."
cd "$PROJECT_ROOT/diwani-platform"

# Stop existing
docker compose -f docker-compose.prod.yml down --remove-orphans || true

# Prune unused (optional, be careful)
# docker system prune -f

# Build and Start
docker compose -f docker-compose.prod.yml up -d --build

# 5. Cleanup
echo "🧹 Cleaning up temp files..."
rm -rf ../temp_extract

echo "✅ Deployment Complete!"
docker compose -f docker-compose.prod.yml ps
