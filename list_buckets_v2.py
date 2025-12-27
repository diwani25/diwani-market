import os
from google.cloud import storage
import json

# Try to get path from env, otherwise guess the container default
CREDENTIALS_PATH = os.environ.get("GOOGLE_APPLICATION_CREDENTIALS", "/app/diwani-platform-5eab347d2521.json")

def list_buckets():
    try:
        print(f"Refeencing credentials at: {CREDENTIALS_PATH}")
        
        if not os.path.exists(CREDENTIALS_PATH):
            print(f"Error: Credentials file NOT found at {CREDENTIALS_PATH}")
            # Try to list /app to see what's there
            if os.path.exists("/app"):
                print("Listing /app contents:")
                print(os.listdir("/app"))
            return

        # Explicitly set the env var just in case it wasn't picked up by the library implicitly
        os.environ["GOOGLE_APPLICATION_CREDENTIALS"] = CREDENTIALS_PATH
        
        # Initialize client (will fail if creds are invalid)
        client = storage.Client()
        print(f"Successfully Authenticated. Project: {client.project}")
        
        print("Listing buckets...")
        buckets = list(client.list_buckets())
        
        if not buckets:
            print("No buckets found in this project.")
        else:
            print(f"--- FOUND {len(buckets)} BUCKETS ---")
            for bucket in buckets:
                print(f"BUCKET_NAME: {bucket.name}")

    except Exception as e:
        print(f"Failed to interact with GCS: {e}")

if __name__ == "__main__":
    list_buckets()
