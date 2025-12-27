#!/usr/bin/env python
import os
import django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings.production')
django.setup()

from apps.users.models import OTPCode
otp = OTPCode.objects.filter(is_used=False).order_by('-created_at').first()
if otp:
    print('OTP:', otp.code)
else:
    print('No OTP found')

