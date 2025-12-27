import os
import django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings.production')
django.setup()

from django.contrib.auth import get_user_model
User = get_user_model()
new_phone = '+966539357405'
new_email = 'admin@diwanico.com'
password = 'Diwani@farah@2025'

# 1. Check for users with the same phone or email
user_with_phone = User.objects.filter(phone_number=new_phone).first()
user_with_email = User.objects.filter(email=new_email).first()

if user_with_phone:
    # Update existing phone user
    user_with_phone.email = new_email
    user_with_phone.is_staff = True
    user_with_phone.is_superuser = True
    user_with_phone.set_password(password)
    user_with_phone.save()
    print(f'Updated existing user with phone {new_phone} with new password')
elif user_with_email:
    # Update existing email user
    user_with_email.phone_number = new_phone
    user_with_email.is_staff = True
    user_with_email.is_superuser = True
    user_with_email.set_password(password)
    user_with_email.save()
    print(f'Updated existing user with email {new_email} with new password')
else:
    # Create new
    User.objects.create_superuser(phone_number=new_phone, email=new_email, password=password)
    print(f'Created new superuser {new_phone} with new password')
