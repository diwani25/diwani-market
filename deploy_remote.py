import subprocess
import base64
import os
import sys

# Configuration
key_path = r"C:\Users\sabri\.ssh\diwani_key"
script_path = r"c:\boot diwani\market\remote_deploy_fix.sh"
remote_user = "fathi"
remote_host = "34.166.88.245"

def run_remote_deployment():
    if not os.path.exists(script_path):
        print(f"Error: Script not found at {script_path}")
        sys.exit(1)

    print(f"Reading deployment script from {script_path}...")
    try:
        with open(script_path, "rb") as f:
            script_bytes = f.read()
    except Exception as e:
        print(f"Error reading script: {e}")
        sys.exit(1)

    # Encode to Base64 to avoid line-ending and escaping issues
    b64_script = base64.b64encode(script_bytes).decode("utf-8")
    
    # The command to run on the remote server
    # It decodes the base64 string back to original script and pipes it to bash
    remote_command_string = f"echo {b64_script} | base64 -d | bash"

    # Construct SSH command as a list to avoid local shell parsing of pipes
    ssh_cmd = [
        "ssh",
        "-i", key_path,
        "-o", "StrictHostKeyChecking=no",
        f"{remote_user}@{remote_host}",
        remote_command_string
    ]

    print("🚀 Connecting to remote server and executing deployment script...")
    
    # Execute
    try:
        result = subprocess.run(
            ssh_cmd, 
            capture_output=True, 
            text=True, 
            check=False # We handle return code manually
        )
        
        # Print outputs
        if result.stdout:
            print("\n--- Remote Output ---")
            print(result.stdout)
        
        if result.stderr:
            print("\n--- Remote Errors/Warnings ---")
            print(result.stderr)
            
        if result.returncode == 0:
            print("\n✅ Remote execution completed successfully.")
        else:
            print(f"\n❌ Remote execution failed with exit code {result.returncode}")
            sys.exit(result.returncode)
            
    except FileNotFoundError:
        print("Error: 'ssh' executable not found. Please ensure OpenSSH is installed and in PATH.")
        sys.exit(1)
    except Exception as e:
        print(f"An unexpected error occurred: {e}")
        sys.exit(1)

if __name__ == "__main__":
    run_remote_deployment()
