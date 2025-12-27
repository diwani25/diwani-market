import yaml
import sys
import re

# Safely read and patch the file without full YAML parsing to preserve comments/structure if possible,
# or just do a safe string replacement since we know the target line.

file_path = "/home/fathi/market/market/diwani-platform/docker-compose.prod.yml"

try:
    with open(file_path, 'r') as f:
        content = f.read()

    # The target pattern causing issues: command: redis-server --requirepass "${REDIS_PASSWORD}"
    # We want to change it to: command: redis-server --requirepass ${REDIS_PASSWORD} 
    # OR better: remove the quotes around the variable if they are causing the "wrong number of args"

    # Pattern: match 'command: redis-server' then anything then '--requirepass' then quote then var then quote
    # Redis argument parsing can be tricky with quotes in YAML + Shell. 
    # Best practice for redis in docker-compose: command: redis-server --requirepass ${REDIS_PASSWORD} (no quotes)
    
    new_content = re.sub(
        r'command:\s+redis-server\s+.*--requirepass\s+"?\$\{REDIS_PASSWORD\}"?.*',
        'command: redis-server --requirepass ${REDIS_PASSWORD} --appendonly yes --appendfsync everysec --maxmemory 768mb --maxmemory-policy allkeys-lru',
        content
    )

    if new_content == content:
        print("No changes made. Pattern might not match.")
    else:
        with open(file_path, 'w') as f:
            f.write(new_content)
        print("Successfully patched docker-compose.prod.yml")

except Exception as e:
    print(f"Error patching file: {e}")
    sys.exit(1)
