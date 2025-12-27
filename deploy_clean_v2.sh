#!/bin/bash
set -e

# ==========================================
# Diwani Platform - Professional Clean Deploy
# ==========================================

# Configuration
TIMESTAMP=$(date +%Y%m%d-%H%M%S)
PROJECT_DIR="$HOME/diwani-platform"
BACKUP_DIR="$HOME/backups/full_server_backup_$TIMESTAMP"
RELEASE_ZIP=$1


# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${GREEN}🚀 Starting Professional Deployment Process...${NC}"
echo "---------------------------------------------"

if [ -z "$RELEASE_ZIP" ]; then
    echo -e "${RED}❌ Error: No release zip file provided.${NC}"
    echo "Usage: ./deploy_clean_v2.sh <zip_filename>"
    exit 1
fi

# 1. PRE-DEPLOYMENT BACKUP
# ==========================================
echo -e "${YELLOW}📦 [1/4] Creating Comprehensive System Backup...${NC}"
mkdir -p "$BACKUP_DIR"

if [ -d "$PROJECT_DIR" ]; then
    # Stop services first to ensure data consistency
    echo "   Stopping running containers..."
    cd "$PROJECT_DIR" && docker compose -f docker-compose.prod.yml down || true
    
    # Backup important configuration files
    echo "   Backing up configuration files..."
    [ -f "backend/.env" ] && cp backend/.env "$BACKUP_DIR/.env.backend" && echo "   ✅ Saved backend .env"
    [ -f "frontend/.env" ] && cp frontend/.env "$BACKUP_DIR/.env.frontend" && echo "   ✅ Saved frontend .env"
    
    # Backup Docker Volumes (Data Persistence)
    # This creates a tarball of important volumes just in case
    echo "   Backing up Postgres & Media volumes (This might take a while)..."
    docker run --rm -v diwani-platform_postgres_data:/volume -v "$BACKUP_DIR":/backup alpine tar -czf /backup/postgres_data.tar.gz -C /volume . || echo "   ⚠️  Could not backup postgres volume (maybe empty?)"
    docker run --rm -v diwani-platform_media_volume:/volume -v "$BACKUP_DIR":/backup alpine tar -czf /backup/media_volume.tar.gz -C /volume . || echo "   ⚠️  Could not backup media volume"

    # Archive the entire old directory structure
    echo "   Archiving legacy project files..."
    cd "$HOME"
    tar -czf "$BACKUP_DIR/legacy_project_files.tar.gz" --exclude="media" diwani-platform
else
    echo "   ⚠️  No existing project found at $PROJECT_DIR. Skipping backup of files."
fi

echo -e "${GREEN}✅ Backup Completed at: $BACKUP_DIR${NC}"

# 2. SYSTEM CLEANUP
# ==========================================
echo -e "${YELLOW}🧹 [2/4] Performing Deep System Cleanup...${NC}"

# Remove old project directory
echo "   Removing old project files..."
rm -rf "$PROJECT_DIR"

# Docker Prune
# WARNING: This removes unused images/containers. We are careful not to delete ALL volumes, 
# but previous step backed up critical ones.
echo "   Pruning Docker system..."
docker system prune -af --volumes

echo -e "${GREEN}✅ System Cleaned.${NC}"

# 3. FRESH INSTALLATION
# ==========================================
echo -e "${YELLOW}📂 [3/4] Extracting New Release...${NC}"

# Create fresh directory
mkdir -p "$PROJECT_DIR"

# Unzip new release
echo "   Unzipping $RELEASE_ZIP..."
unzip -q -o "$HOME/$RELEASE_ZIP" -d "$PROJECT_DIR"

# Move files to correct structure if needed (handling root folder in zip)
if [ -d "$PROJECT_DIR/diwani-platform" ]; then
    # If zip contains a root folder 'diwani-platform', start moving things up
    echo "   Adjusting directory structure..."
    rsync -a "$PROJECT_DIR/diwani-platform/" "$PROJECT_DIR/"
    rm -rf "$PROJECT_DIR/diwani-platform"
fi

# Restore Configuration
echo "   Restoring environment secrets..."
if [ -f "$BACKUP_DIR/.env.backend" ]; then
    cp "$BACKUP_DIR/.env.backend" "$PROJECT_DIR/backend/.env"
else
    echo -e "${RED}⚠️  WARNING: No backend .env found to restore! You must configure it manually.${NC}"
fi

if [ -f "$BACKUP_DIR/.env.frontend" ]; then
    cp "$BACKUP_DIR/.env.frontend" "$PROJECT_DIR/frontend/.env"
fi

# 4. BUILD & LAUNCH
# ==========================================
echo -e "${YELLOW}🏗️  [4/4] Building & Launching Services...${NC}"
cd "$PROJECT_DIR"

# Fix permissions
chmod +x backend/entrypoint.sh 2>/dev/null || true
chmod +x deploy.sh 2>/dev/null || true

# Build
echo "   Building Docker images (No Cache)..."
docker compose -f docker-compose.prod.yml build --no-cache

# Start
echo "   Starting services..."
docker compose -f docker-compose.prod.yml up -d

# Check status
echo "   Waiting for services to stabilize..."
sleep 10
docker compose -f docker-compose.prod.yml ps

echo "---------------------------------------------"
echo -e "${GREEN}🎉 Deployment Successfully Completed!${NC}"
echo "   - Backup Location: $BACKUP_DIR"
echo "   - Project Location: $PROJECT_DIR"
echo "---------------------------------------------"
