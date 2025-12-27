#!/usr/bin/env python
"""Check master products"""
import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings.production')
django.setup()

from apps.products.models import MasterProduct

print('Master products count:', MasterProduct.objects.count())
products = MasterProduct.objects.all()[:5]
for p in products:
    print(f'  - {p.name}')

