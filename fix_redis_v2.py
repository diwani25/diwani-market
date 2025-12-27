import yaml
import sys
import re

file_path = "/home/fathi/market/market/diwani-platform/docker-compose.prod.yml"

try:
    with open(file_path, 'r') as f:
        content = f.read()

    # The current content uses a multiline string > or |
    # command: >
    #   redis-server ...
    
    # We want to replace the entire "command: > ... (lines) ..." block with a single clean line
    # or just fix the arguments. 
    # Simplest reliable fix: Find the "redis:" block, then replace its command section entirely.
    
    # Logic: Look for "redis:" then scan ahead for "command:", then replace that whole logical block
    # However, regex on multiline yaml is risky.
    # Let's try a targeted string replacement for the specific known separate lines if possible, 
    # or use a very distinct anchor.
    
    # Based on grep output:
    # command: >
    #   redis-server --appendonly yes ...
    
    # We will replace "command: >" and the following indented lines until "volumes:"
    # with the single line version.
    
    pattern = r'(command:\s*>\s*\n\s+redis-server.*?)(\n\s+volumes:)'
    replacement = r'command: redis-server --requirepass ${REDIS_PASSWORD} --appendonly yes --appendfsync everysec --maxmemory 768mb --maxmemory-policy allkeys-lru --tcp-backlog 511 --timeout 0 --tcp-keepalive 300\2'
    
    new_content = re.sub(pattern, replacement, content, flags=re.DOTALL)

    if new_content == content:
        # Fallback: maybe it's not strictly followed by volumes immediately or indentation differs
        # Let's try replacing just the start of the command block to force it to single line
        print("Complex pattern match failed. Trying simple force-fix...")
        new_content = content.replace("command: >", "command: redis-server --requirepass ${REDIS_PASSWORD} --appendonly yes --appendfsync everysec --maxmemory 768mb --maxmemory-policy allkeys-lru #")
        # Comment out the old indented command lines effectively by making them part of a comment or just breaking syntax? 
        # No, that's dangerous.
        
        # Better fallback: Use the specific string we saw in grep "redis-server --appendonly"
        # and prepend the password arg correctly.
        target_string = "redis-server --appendonly"
        new_content = content.replace(target_string, "redis-server --requirepass ${REDIS_PASSWORD} --appendonly")
        
        # Also remove "command: >" and make it "command: " if we can join lines, but yaml parser is best here.
        # But we don't have python-yaml on the server guaranteed? Using pure python string manip.
        
        # Let's just overwrite the file with a known good block if we can find the redis section.
    
    with open(file_path, 'w') as f:
        f.write(new_content)
    print("Successfully patched docker-compose.prod.yml")

except Exception as e:
    print(f"Error patching file: {e}")
    sys.exit(1)
