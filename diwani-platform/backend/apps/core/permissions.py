from django.core.exceptions import PermissionDenied
from ninja.errors import HttpError
from apps.users.models import UserType

def ensure_verified_vendor(request):
    """
    التحقق من أن المستخدم تاجر موثق.
    يرفع خطأ 403 إذا لم يكن التاجر موثقاً.
    """
    user = request.auth
    
    # 1. التحقق من أن المستخدم تاجر
    if user.user_type != UserType.VENDOR:
        raise HttpError(403, "هذا الإجراء متاح للتجار فقط")

    # 2. التحقق من وجود ملف تعريف التاجر
    if not hasattr(user, 'vendor_profile'):
        raise HttpError(403, "لم يتم العثور على ملف تعريف التاجر")

    # 3. التحقق من حالة التوثيق (Gate Logic)
    # نتحقق من الحقل is_verified في المستخدم أو verification_status في الملف الشخصي
    # بناءً على نموذج البيانات، is_verified موجود في User
    if not user.is_verified:
        raise HttpError(403, "عفواً، يجب توثيق حساب المنشأة قبل رفع المنتجات. يرجى إكمال إجراءات التحقق في لوحة التحكم.")
    
    # يمكن أيضاً التحقق من حالة الملف الشخصي لزيادة التأكيد
    from apps.users.models import VerificationStatus
    if user.vendor_profile.verification_status != VerificationStatus.VERIFIED:
         raise HttpError(403, "ملف التاجر غير موثق بالكامل.")

    return True
