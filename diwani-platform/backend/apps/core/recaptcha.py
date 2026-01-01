"""
Google reCAPTCHA v3 Verification Utility
========================================
أداة التحقق من reCAPTCHA v3
"""

import logging
import requests
from typing import Optional
from django.conf import settings

logger = logging.getLogger(__name__)

RECAPTCHA_VERIFY_URL = "https://www.google.com/recaptcha/api/siteverify"


def verify_recaptcha(token: str, remote_ip: Optional[str] = None, threshold: Optional[float] = None) -> tuple[bool, Optional[str]]:
    """
    التحقق من reCAPTCHA v3 token
    
    Args:
        token: reCAPTCHA token من Frontend
        remote_ip: IP address للعميل (اختياري)
        threshold: الحد الأدنى للـ score (إذا لم يُحدد، يستخدم من settings)
    
    Returns:
        tuple: (success: bool, error_message: Optional[str])
    """
    # الحصول على المفاتيح من settings
    secret_key = getattr(settings, 'RECAPTCHA_SECRET_KEY', None)
    
    # الحصول على threshold من settings إذا لم يُحدد
    if threshold is None:
        threshold = getattr(settings, 'RECAPTCHA_THRESHOLD', 0.5)
    
    if not secret_key:
        logger.warning("RECAPTCHA_SECRET_KEY not configured, skipping verification")
        # في حالة عدم وجود المفتاح، نسمح بالطلب (للتطوير)
        if settings.DEBUG:
            return True, None
        return False, "reCAPTCHA not configured"
    
    if not token:
        return False, "reCAPTCHA token is required"
    
    # إعداد البيانات للطلب
    data = {
        'secret': secret_key,
        'response': token,
    }
    
    if remote_ip:
        data['remoteip'] = remote_ip
    
    try:
        # إرسال طلب التحقق
        response = requests.post(
            RECAPTCHA_VERIFY_URL,
            data=data,
            timeout=5
        )
        response.raise_for_status()
        result = response.json()
        
        # التحقق من النتيجة
        if not result.get('success', False):
            error_codes = result.get('error-codes', [])
            error_message = f"reCAPTCHA verification failed: {', '.join(error_codes)}"
            logger.warning(f"reCAPTCHA verification failed: {error_codes}")
            return False, error_message
        
        # التحقق من الـ score (reCAPTCHA v3 يعطي score من 0.0 إلى 1.0)
        score = result.get('score', 0.0)
        if score < threshold:
            logger.warning(f"reCAPTCHA score too low: {score} < {threshold}")
            return False, f"reCAPTCHA score too low: {score}"
        
        # التحقق من hostname (اختياري)
        hostname = result.get('hostname', '')
        allowed_hosts = getattr(settings, 'RECAPTCHA_ALLOWED_HOSTS', [])
        if allowed_hosts and hostname not in allowed_hosts:
            logger.warning(f"reCAPTCHA hostname mismatch: {hostname}")
            return False, f"Invalid hostname: {hostname}"
        
        logger.info(f"reCAPTCHA verified successfully (score: {score})")
        return True, None
        
    except requests.exceptions.RequestException as e:
        logger.error(f"reCAPTCHA verification request failed: {e}")
        # في حالة فشل الطلب، نرفض الطلب (fail closed) للأمان
        # هذا يمنع الهجمات في حالة تعطيل reCAPTCHA service
        return False, f"reCAPTCHA verification service unavailable: {str(e)}"
    except Exception as e:
        logger.error(f"Unexpected error in reCAPTCHA verification: {e}")
        if settings.DEBUG:
            return True, None
        return False, f"reCAPTCHA verification error: {str(e)}"


def is_recaptcha_enabled() -> bool:
    """التحقق من تفعيل reCAPTCHA"""
    secret_key = getattr(settings, 'RECAPTCHA_SECRET_KEY', None)
    return bool(secret_key) and not settings.DEBUG
