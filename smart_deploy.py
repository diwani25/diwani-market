import subprocess
import base64
import os
import sys

# Configuration
key_path = r"C:\Users\sabri\.ssh\diwani_key"
remote_user = "fathi"
remote_host = "34.166.88.245"

def run_smart_deploy():
    # Helper script to run on server: Find compose file -> cd to dir -> run up
    # Using 'find' to locate the file within 2 levels deep to avoid full scan
    remote_bash_script = """
    BASE_DIR=~/market
    echo "🔍 Searching for docker-compose.prod.yml in $BASE_DIR..."
    
    COMPOSE_FILE=$(find $BASE_DIR -maxdepth 3 -name "docker-compose.prod.yml" | head -n 1)
    
    if [ -z "$COMPOSE_FILE" ]; then
        echo "⚠️  Could not find docker-compose.prod.yml. Checking for standard docker-compose.yml..."
         COMPOSE_FILE=$(find $BASE_DIR -maxdepth 3 -name "docker-compose.yml" | head -n 1)
    fi

    if [ -n "$COMPOSE_FILE" ]; then
        WORK_DIR=$(dirname "$COMPOSE_FILE")
        FILE_NAME=$(basename "$COMPOSE_FILE")
        
        echo "✅ Found deployment file at: $COMPOSE_FILE"
        echo "📂 Entering directory: $WORK_DIR"
        cd "$WORK_DIR"
        
        echo "🚀 Starting Deployment..."
        echo "--------------------------------"
        docker-compose -f "$FILE_NAME" up -d --build --remove-orphans
        
        if [ $? -eq 0 ]; then
             echo "--------------------------------"
             echo "✅ Deployment Successful!"
             docker ps
        else
             echo "❌ Deployment command failed."
             exit 1
        fi
    else
        echo "❌ Fatal: Could not find any docker-compose file in $BASE_DIR"
        echo "Listing contents of $BASE_DIR for debugging:"
        ls -R $BASE_DIR | head -n 20
        exit 1
    fi
    """

    # Encode script
    b64_script = base64.b64encode(remote_bash_script.encode("utf-8")).decode("utf-8")
    remote_command_string = f"echo {b64_script} | base64 -d | bash"

    ssh_cmd = [
        "ssh",
        "-i", key_path,
        "-o", "StrictHostKeyChecking=no",
        f"{remote_user}@{remote_host}",
        remote_command_string
    ]

    print("🚀 Connecting to remote server to locate and deploy...")
    try:
        subprocess.run(ssh_cmd, check=True)
    except subprocess.CalledProcessError as e:
        print(f"❌ SSH Command failed with exit code {e.returncode}")
    except Exception as e:
        print(f"❌ Execution error: {e}")

if __name__ == "__main__":
    run_smart_deploy()
