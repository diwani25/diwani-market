import os

# Paths
base_dir = "/home/fathi/market/market/diwani-platform"
prod_settings_path = os.path.join(base_dir, "backend/config/settings/production.py")
backend_env_path = os.path.join(base_dir, "backend/.env")
root_env_path = os.path.join(base_dir, ".env")

# 1. Patch production.py
try:
    with open(prod_settings_path, 'r') as f:
        content = f.read()
    
    # Replace the list of allowed storage backends
    # Original: USE_STORAGE not in ['s3', 'gcs']
    # Target: USE_STORAGE not in ['s3', 'gcs', 'local']
    
    if "['s3', 'gcs', 'local']" not in content:
        new_content = content.replace("['s3', 'gcs']", "['s3', 'gcs', 'local']")
        if new_content != content:
            with open(prod_settings_path, 'w') as f:
                f.write(new_content)
            print("Successfully patched production.py")
        else:
            print("production.py pattern not found (or already patched).")
    else:
        print("production.py already patched.")

except Exception as e:
    print(f"Error patching production.py: {e}")

# 2. Append USE_STORAGE=local to .env files if not present
def append_env(path):
    try:
        if not os.path.exists(path):
            print(f"Warning: {path} does not exist.")
            return
            
        with open(path, 'r') as f:
            env_content = f.read()
            
        if "USE_STORAGE" not in env_content:
            with open(path, 'a') as f:
                f.write("\nUSE_STORAGE=local\n")
            print(f"Appended USE_STORAGE=local to {path}")
        else:
            # Check if it's set to something else or empty?
            # For now, assume if present it might be wrong, but appending again overrides usually in bash sourcing, 
            # but python-dotenv reads first match or last? Usually top-down. 
            # Safest is to check if it matches 'local'.
            print(f"USE_STORAGE already exists in {path}")

    except Exception as e:
        print(f"Error patching {path}: {e}")

append_env(backend_env_path)
append_env(root_env_path)
