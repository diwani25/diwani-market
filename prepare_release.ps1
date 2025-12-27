# prepare_release.ps1
$ErrorActionPreference = "Stop"

$workspaceRoot = "c:\boot diwani\market"
$releaseDir = "$workspaceRoot\release_build"
$date = Get-Date -Format "yyyyMMdd-HHmm"
$zipName = "diwani-release-$date.zip"
$zipPath = "$releaseDir\$zipName"

# Create release directory
if (!(Test-Path $releaseDir)) {
                                        New-Item -ItemType Directory -Path $releaseDir | Out-Null
}

Write-Host "📦 Preparing release package..." -ForegroundColor Cyan

# Define exclusions
$exclude = @(
                                        "node_modules",
                                        "venv",
                                        ".git",
                                        ".idea",
                                        ".vscode",
                                        "__pycache__",
                                        "*.pyc",
                                        "*.log",
                                        "build",
                                        "dist",
                                        "release_build",
                                        "*.zip",
                                        "*.rar",
                                        "*.tar.gz",
                                        "*.7z",
                                        "test_results*",
                                        ".DS_Store"
)

# Use git archive if available for cleaner build, otherwise fallback to Compress-Archive
# We will use 7z if available, or Compress-Archive
# For reliability in this environment, we'll manually select folders to compress

$foldersToCompress = @(
                                        "diwani-platform", 
                                        "frontend",
                                        "README.md"
)

Write-Host "⏳ Compressing files to $zipName (This may take a moment)..." -ForegroundColor Yellow

# Temporary directory for clean staging
$stageDir = "$releaseDir\stage"
if (Test-Path $stageDir) { Remove-Item -Recurse -Force $stageDir }
New-Item -ItemType Directory -Path $stageDir | Out-Null

# Copy files ensuring we don't copy excluded items (basic copy then cleanup is easier securely)
foreach ($item in $foldersToCompress) {
                                        if (Test-Path "$workspaceRoot\$item") {
                                                                                Write-Host "   Copying $item..."
                                                                                Copy-Item -Path "$workspaceRoot\$item" -Destination "$stageDir" -Recurse -Force
                                        }
}

# Cleanup excluded items from staging
Write-Host "🧹 Cleaning up excluded files..."
foreach ($ex in $exclude) {
                                        Get-ChildItem -Path $stageDir -Include $ex -Recurse -Force -ErrorAction SilentlyContinue | Remove-Item -Recurse -Force
}

# Compress
Write-Host "🗜️ Zipping..."
Compress-Archive -Path "$stageDir\*" -DestinationPath $zipPath -Force

# Cleanup stage
Remove-Item -Recurse -Force $stageDir

Write-Host "✅ Release ready: $zipPath" -ForegroundColor Green
Write-Host "👉 Setup 'deploy_server.sh' is also ready to be uploaded."
