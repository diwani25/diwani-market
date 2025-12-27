#!/usr/bin/env python
import os
import django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings.production')
django.setup()

from apps.orders.models import Cart
from apps.orders.services import OrderService
from apps.users.models import User

user = User.objects.filter(user_type="customer").first()
print(f"User: {user.id}")

cart = Cart.objects.filter(user=user).first()
if not cart:
    print("No cart")
    exit()

items_by_vendor = {}
for item in cart.items.select_related("product__vendor").all():
    vid = str(item.product.vendor_id)
    if vid not in items_by_vendor:
        items_by_vendor[vid] = {"items": [], "vendor": item.product.vendor}
    items_by_vendor[vid]["items"].append({
        "product_id": str(item.product.id), 
        "quantity": item.quantity,
        "variant_id": None,
        "selected_options": {}
    })

print(f"Vendors: {len(items_by_vendor)}")

svc = OrderService()
for vid, data in items_by_vendor.items():
    print(f"\nCreating order for vendor {vid}...")
    try:
        r = svc.create_order(
            customer=user, 
            vendor_id=vid, 
            items=data["items"], 
            delivery_type="standard", 
            delivery_address_text="Test Address", 
            delivery_address_type="text", 
            payment_method="cash"
        )
        if r.success:
            print(f"  SUCCESS: Order {r.order.id}")
        else:
            print(f"  FAIL: {r.error} ({r.error_code})")
    except Exception as e:
        import traceback
        print(f"  EXCEPTION: {e}")
        traceback.print_exc()

