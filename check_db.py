import django
import os
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings.production')
django.setup()

from apps.products.models import Category, Product

print("=== CATEGORIES ===")
for c in Category.objects.all()[:5]:
    print(f"AR: {c.name}")
    print(f"EN: {c.name_en if c.name_en else '[EMPTY]'}")
    print("---")

print("\n=== PRODUCTS ===")
for p in Product.objects.all()[:5]:
    print(f"AR: {p.name}")
    print(f"EN: {p.name_en if p.name_en else '[EMPTY]'}")
    print("---")
