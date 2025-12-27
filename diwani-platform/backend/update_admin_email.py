from django.contrib.auth import get_user_model
User = get_user_model()
phone_number = '+966539357405'
new_email = 'contact@diwanico.com'
user = User.objects.filter(phone_number=phone_number).first()
if user:
    user.email = new_email
    user.save()
    print(f'Updated email for user {phone_number} to {new_email}')
else:
    print(f'User {phone_number} not found')
