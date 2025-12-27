import os

# Configuration to apply
CONFIG_UPDATES = {
    "USE_STORAGE": "gcs",
    "GS_BUCKET_NAME": "diwani-media-prod-v1",
    "GS_PROJECT_ID": "diwani-platform" 
}

PATHS = [
    "/home/fathi/market/market/diwani-platform/backend/.env",
    "/home/fathi/market/market/diwani-platform/.env"
]

def update_env_file(path):
    print(f"Updating {path}...")
    try:
        if not os.path.exists(path):
            print(f"Warning: File not found: {path}")
            return

        with open(path, 'r') as f:
            lines = f.readlines()

        new_lines = []
        keys_found = set()

        for line in lines:
            key = line.split('=')[0].strip()
            if key in CONFIG_UPDATES:
                # Update existing key
                new_lines.append(f"{key}={CONFIG_UPDATES[key]}\n")
                keys_found.add(key)
                print(f"  -> Updated {key}")
            else:
                new_lines.append(line)

        # Append missing keys
        for key, value in CONFIG_UPDATES.items():
            if key not in keys_found:
                # Check if it was USE_S3 and we want to disable it or just overwrite USE_STORAGE
                # The prompt implies we just need to set these.
                new_lines.append(f"{key}={value}\n")
                print(f"  -> Appended {key}")
        
        # Ensure USE_S3 is False if it exists?
        # Let's just strictly set our GCS vars. The production.py logic switches on USE_STORAGE.
        
        with open(path, 'w') as f:
            f.writelines(new_lines)
            
    except Exception as e:
        print(f"Error updating {path}: {e}")

for path in PATHS:
    update_env_file(path)

print("Environment configuration complete.")
