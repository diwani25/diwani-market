#!/usr/bin/env python
"""Add a test product for vendor"""
import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings.production')
django.setup()

from apps.users.models import User
from apps.stores.models import Store
from apps.products.models import Product, Category

user = User.objects.filter(phone_number__icontains="512345678").first()
store = Store.objects.filter(owner=user).first()
category = Category.objects.first()

if store and category:
    product = Product.objects.create(
        name="أسمنت بورتلاندي سعودي",
        name_en="Saudi Portland Cement",
        vendor=store,
        category=category,
        price=25.00,
        stock_quantity=100,
        status="active"
    )
    print(f"Created product: {product.name} (ID: {product.id})")
else:
    print(f"Store: {store}, Category: {category}")

