import os
from google.cloud import storage
import json

# Path to the credentials file on the server
CREDENTIALS_PATH = "/home/fathi/market/market/diwani-platform/backend/diwani-platform-5eab347d2521.json"
os.environ["GOOGLE_APPLICATION_CREDENTIALS"] = CREDENTIALS_PATH

def list_buckets():
    try:
        print(f"Using credentials from: {CREDENTIALS_PATH}")
        # Verify file exists
        if not os.path.exists(CREDENTIALS_PATH):
            print("Error: Credentials file not found at path.")
            return

        client = storage.Client()
        print(f"Authenticated with project: {client.project}")
        
        buckets = list(client.list_buckets())
        
        if not buckets:
            print("No buckets found in this project.")
        else:
            print(f"Found {len(buckets)} buckets:")
            for bucket in buckets:
                print(f" - {bucket.name}")

    except Exception as e:
        print(f"Failed to list buckets: {e}")

if __name__ == "__main__":
    list_buckets()
