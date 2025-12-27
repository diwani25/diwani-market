import os
import zipfile
import datetime

def exclude_patterns(path, excludes):
    for exclude in excludes:
        if exclude in path:
            return True
    return False

def zip_project():
    timestamp = datetime.datetime.now().strftime("%Y%m%d-%H%M")
    zip_name = f"release_build/diwani-release-{timestamp}.zip"
    
    if not os.path.exists("release_build"):
        os.makedirs("release_build")

    excludes = [
        "node_modules", "venv", ".git", "__pycache__", ".idea", ".vscode",
        "build", "dist", "release_build", ".zip", ".rar", "media", "staticfiles"
    ]
    
    print(f"📦 Starting compression: {zip_name}")
    
    with zipfile.ZipFile(zip_name, 'w', zipfile.ZIP_DEFLATED) as zipf:
        # Compress diwani-platform
        for root, dirs, files in os.walk("diwani-platform"):
            # Filter directories in place
            dirs[:] = [d for d in dirs if d not in excludes]
            
            for file in files:
                file_path = os.path.join(root, file)
                if not any(ex in file_path for ex in excludes):
                    print(f"  Adding: {file_path}")
                    zipf.write(file_path, file_path)
        
        # Compress frontend
        for root, dirs, files in os.walk("frontend"):
             # Filter directories in place
            dirs[:] = [d for d in dirs if d not in excludes]

            for file in files:
                file_path = os.path.join(root, file)
                if not any(ex in file_path for ex in excludes):
                    print(f"  Adding: {file_path}")
                    zipf.write(file_path, file_path)
                    
        # Add scripts
        if os.path.exists("deploy_server.sh"):
             zipf.write("deploy_server.sh", "deploy_server.sh")
             
    print(f"✅ Compression complete! File saved at: {zip_name}")

if __name__ == "__main__":
    zip_project()
