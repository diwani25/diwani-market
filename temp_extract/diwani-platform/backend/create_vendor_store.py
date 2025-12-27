#!/usr/bin/env python
"""Create store for vendor"""
import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings.production')
django.setup()

from apps.users.models import User
from apps.stores.models import Store

user = User.objects.filter(phone_number__icontains="512345678").first()
if user:
    print(f"Found user: {user.first_name}")
    store, created = Store.objects.get_or_create(
        owner=user,
        defaults={
            "name": "Ahmed Store",
            "name_en": "Ahmed Building Materials",
            "description": "Building materials store",
            "status": "active",
            "verification_status": "verified",
            "phone": user.phone_number,
            "address": "Riyadh, Saudi Arabia",
            "city": "Riyadh",
        }
    )
    if created:
        print(f"Store created: {store.name}")
    else:
        print(f"Store exists: {store.name}")
else:
    print("User not found")

