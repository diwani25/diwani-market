import os
import django
import traceback

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings.production')
django.setup()

from django.test import Client

print('=== Testing API with Django Test Client ===')
try:
    client = Client()
    
    # استدعاء الـ API
    response = client.get('/api/v1/products/products')
    
    print(f'Status Code: {response.status_code}')
    print(f'Content Type: {response.get("Content-Type")}')
    
    if response.status_code == 200:
        print(f'Success! Response: {response.content[:500]}')
    else:
        print(f'Error Response: {response.content}')
        
except Exception as e:
    print(f'ERROR: {type(e).__name__}: {e}')
    traceback.print_exc()
