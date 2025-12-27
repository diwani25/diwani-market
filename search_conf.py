import os

search_string = "GS_BUCKET_NAME"
root_dirs = ["/home/fathi/market", "/home/fathi/diwani-platform"]

print(f"Searching for '{search_string}' in {root_dirs}...")

for root_dir in root_dirs:
    if not os.path.exists(root_dir):
        continue
        
    for dirpath, dirnames, filenames in os.walk(root_dir):
        # Skip hidden dirs like .git to speed up
        if '.git' in dirnames:
            dirnames.remove('.git')
        if '__pycache__' in dirnames:
            dirnames.remove('__pycache__')
            
        for filename in filenames:
            filepath = os.path.join(dirpath, filename)
            try:
                # Skip seemingly binary files or very large files
                if filename.endswith(('.pyc', '.so', '.o', '.png', '.jpg', '.gz', '.zip')):
                    continue
                
                with open(filepath, 'r', encoding='utf-8', errors='ignore') as f:
                    content = f.read()
                    if search_string in content:
                        print(f"FOUND in: {filepath}")
                        # Print the specific line
                        for line in content.splitlines():
                            if search_string in line:
                                print(f"  -> {line.strip()}")
            except Exception as e:
                # Ignore read errors
                pass
