import os

# Paths
base_dir = "/home/fathi/market/market/diwani-platform"
prod_settings_path = os.path.join(base_dir, "backend/config/settings/production.py")
backend_env_path = os.path.join(base_dir, "backend/.env")
root_env_path = os.path.join(base_dir, ".env")

# 1. Revert production.py
try:
    with open(prod_settings_path, 'r') as f:
        content = f.read()
    
    # Revert: ['s3', 'gcs', 'local'] -> ['s3', 'gcs']
    
    if "['s3', 'gcs', 'local']" in content:
        new_content = content.replace("['s3', 'gcs', 'local']", "['s3', 'gcs']")
        with open(prod_settings_path, 'w') as f:
            f.write(new_content)
        print("Successfully reverted production.py")
    else:
        print("production.py already reverted or pattern not found.")

except Exception as e:
    print(f"Error reverting production.py: {e}")

# 2. Remove USE_STORAGE=local from .env files
def clean_env(path):
    try:
        if not os.path.exists(path):
            return
            
        with open(path, 'r') as f:
            lines = f.readlines()
            
        new_lines = [line for line in lines if "USE_STORAGE=local" not in line]
        
        if len(new_lines) != len(lines):
            with open(path, 'w') as f:
                f.writelines(new_lines)
            print(f"Cleaned USE_STORAGE=local from {path}")
        else:
            print(f"No USE_STORAGE=local found in {path}")

    except Exception as e:
        print(f"Error cleaning {path}: {e}")

clean_env(backend_env_path)
clean_env(root_env_path)
