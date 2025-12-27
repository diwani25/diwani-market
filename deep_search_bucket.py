import os

# Define search terms
terms = ["bucket", "diwani-platform", "GS_BUCKET_NAME", "GOOGLE_STORAGE_BUCKET"]
files_to_check = [
    "/home/fathi/market/market/diwani-platform/backend/config/settings/base.py",
    "/home/fathi/market/market/diwani-platform/backend/config/settings/production.py",
    "/home/fathi/market/market/diwani-platform/backend/.env",
    "/home/fathi/market/market/diwani-platform/backend/.env.example"
]

print("Scanning for bucket configuration...")

for filepath in files_to_check:
    if os.path.exists(filepath):
        print(f"--- Checking {filepath} ---")
        try:
            with open(filepath, 'r') as f:
                lines = f.readlines()
                for i, line in enumerate(lines):
                    for term in terms:
                        if term.lower() in line.lower():
                            print(f"{i+1}: {line.strip()}")
        except Exception as e:
            print(f"Error reading {filepath}: {e}")
    else:
        print(f"File not found: {filepath}")

# Also list specifically if there is any other interesting file in the root
print("--- Listing potential config files ---")
try:
    for root, dirs, files in os.walk("/home/fathi/market/market/diwani-platform"):
        for file in files:
            if file.endswith((".json", ".yaml", ".yml", ".env", ".conf", ".ini")):
                # Filter out standard noise
                if "node_modules" in root or "venv" in root or "static" in root:
                    continue
                print(os.path.join(root, file))
except Exception as e:
    print(e)
