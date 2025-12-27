$ErrorActionPreference = "Stop"
Write-Host "Starting remote backup process..."

# Define paths
$IdentityFile = "$env:USERPROFILE\.ssh\diwani_key"
$RemoteHost = "fathi@34.166.88.245"

# Backup commands
# 1. Create backup dir
# 2. Copy root .env
# 3. Copy backend .env
$RemoteCommand = "mkdir -p /home/fathi/diwani_backup && " +
                 "cp -v /home/fathi/diwani/market/diwani-platform/.env /home/fathi/diwani_backup/.env && " +
                 "cp -v /home/fathi/diwani/market/diwani-platform/backend/.env /home/fathi/diwani_backup/backend_.env"

Write-Host "Identity File: $IdentityFile"
Write-Host "Target: $RemoteHost"

try {
    # Execute SSH command
    ssh -o StrictHostKeyChecking=no -i $IdentityFile $RemoteHost $RemoteCommand
    
    if ($LASTEXITCODE -eq 0) {
        Write-Host "✅ Backup completed successfully!"
    } else {
        Write-Host "❌ Backup failed with exit code $LASTEXITCODE"
        exit 1
    }
} catch {
    Write-Host "❌ An error occurred: $_"
    exit 1
}
