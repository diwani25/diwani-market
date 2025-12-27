import os

env_path = '/home/fathi/diwani/market/diwani-platform/backend/.env'
if not os.path.exists(env_path):
    print(f"Error: {env_path} not found")
    exit(1)

with open(env_path, 'r') as f:
    lines = f.readlines()

new_lines = []
found_from = False
found_admins = False

for line in lines:
    if line.startswith('DEFAULT_FROM_EMAIL='):
        new_lines.append('DEFAULT_FROM_EMAIL=contact@diwanico.com\n')
        found_from = True
    elif line.startswith('ADMIN_EMAILS='):
        new_lines.append('ADMIN_EMAILS=contact@diwanico.com,contact@diwani-ai.com\n')
        found_admins = True
    else:
        new_lines.append(line)

if not found_from:
    new_lines.append('DEFAULT_FROM_EMAIL=contact@diwanico.com\n')
if not found_admins:
    new_lines.append('ADMIN_EMAILS=contact@diwanico.com,contact@diwani-ai.com\n')

with open(env_path, 'w') as f:
    f.writelines(new_lines)

print("Successfully updated .env with new email settings.")
