"""
===================================
منصة ديواني - Production Settings
إعدادات الإنتاج المتقدمة
===================================
"""

import os

import sentry_sdk
from sentry_sdk.integrations.celery import CeleryIntegration
from sentry_sdk.integrations.django import DjangoIntegration
from sentry_sdk.integrations.logging import LoggingIntegration
from sentry_sdk.integrations.redis import RedisIntegration

from .base import *  # noqa: F401, F403


# ===================================
# Sentry Filter Functions (must be defined before init)
# ===================================
def filter_sentry_events(event, hint):
    """
    فلترة الأحداث قبل إرسالها لـ Sentry
    """
    # تجاهل أخطاء 4xx
    if 'exception' in event:
        exc_info = hint.get('exc_info')
        if exc_info:
            exc_type = exc_info[0]
            exc_name = exc_type.__name__ if exc_type else ''

            # تجاهل أخطاء الـ 404
            if exc_name in ['Http404', 'NotFound', 'ObjectDoesNotExist']:
                return None

            # تجاهل أخطاء التحقق
            if exc_name in ['ValidationError', 'PermissionDenied']:
                return None

    # إزالة البيانات الحساسة
    if 'request' in event:
        request_data = event['request']

        # إزالة headers الحساسة
        if 'headers' in request_data:
            sensitive_headers = ['Authorization', 'Cookie', 'X-API-Key']
            for header in sensitive_headers:
                if header in request_data['headers']:
                    request_data['headers'][header] = '[Filtered]'

        # إزالة بيانات الدفع
        if 'data' in request_data and isinstance(request_data['data'], dict):
            sensitive_fields = ['card_number', 'cvv', 'password', 'secret_key']
            for field in sensitive_fields:
                if field in request_data['data']:
                    request_data['data'][field] = '[Filtered]'

    return event


def filter_sentry_transactions(event, hint):
    """
    فلترة transactions قبل إرسالها
    """
    # تجاهل health checks
    if 'transaction' in event:
        transaction = event['transaction']
        if '/health' in transaction or '/metrics' in transaction:
            return None

    return event


# ===================================
# Production Security Settings
# ===================================
DEBUG = False
_default_hosts = [
    '78.47.223.71',
    '34.166.88.245',
    'www.diwani-ai.com',
    'diwani-ai.com',
    'www.diwanico.com',
    'diwanico.com',
    'localhost',
    '127.0.0.1',
    'backend',
    'nginx',
]
_env_hosts = env.list('ALLOWED_HOSTS', default=[])
ALLOWED_HOSTS = sorted(set(_env_hosts + _default_hosts))

# Security Headers
SECURE_SSL_REDIRECT = True
SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
SECURE_HSTS_SECONDS = 31536000  # 1 year
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
SECURE_HSTS_PRELOAD = True
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_BROWSER_XSS_FILTER = True
SECURE_REDIRECT_EXEMPT = [
    r'^health/$',
    r'^api/health/$',
    r'^metrics$',
]

# إعدادات أمان إضافية
SECURE_REFERRER_POLICY = 'strict-origin-when-cross-origin'
SECURE_CROSS_ORIGIN_OPENER_POLICY = 'same-origin-allow-popups'

# Content Security Policy (CSP)
CSP_DEFAULT_SRC = ("'self'",)
CSP_SCRIPT_SRC = ("'self'", "'unsafe-inline'", "cdn.jsdelivr.net", "fonts.googleapis.com")
CSP_STYLE_SRC = ("'self'", "'unsafe-inline'", "fonts.googleapis.com")
CSP_IMG_SRC = ("'self'", "data:", "blob:", "*.s3.amazonaws.com", "storage.googleapis.com")
CSP_FONT_SRC = ("'self'", "fonts.gstatic.com", "data:")
CSP_CONNECT_SRC = ("'self'", "api.sentry.io", "*.diwanico.com")

# Session Security
SESSION_COOKIE_SECURE = True
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = 'Lax'
SESSION_COOKIE_AGE = env.int('SESSION_COOKIE_AGE', default=86400)  # 24 hours

# CSRF Security (Enhanced)
CSRF_COOKIE_SECURE = True
CSRF_COOKIE_HTTPONLY = True
CSRF_COOKIE_SAMESITE = 'Lax'
CSRF_COOKIE_NAME = '__Secure-diwani_csrftoken'
CSRF_COOKIE_AGE = 31449600  # سنة واحدة
CSRF_COOKIE_DOMAIN = env('CSRF_COOKIE_DOMAIN', default=None)
CSRF_HEADER_NAME = 'HTTP_X_CSRFTOKEN'
CSRF_USE_SESSIONS = False

# Session Security (Enhanced)
SESSION_COOKIE_SECURE = True
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = 'Lax'
SESSION_COOKIE_NAME = '__Secure-diwani_sessionid'
SESSION_COOKIE_AGE = 1209600  # 14 يوم
SESSION_EXPIRE_AT_BROWSER_CLOSE = False
SESSION_SAVE_EVERY_REQUEST = False
# CSRF_TRUSTED_ORIGINS: Build from ALLOWED_HOSTS
# Handle both string (comma-separated) and list formats
hosts_list = [h.strip() for h in ALLOWED_HOSTS if h.strip()]

CSRF_TRUSTED_ORIGINS = [
    f"https://{host}" for host in hosts_list if not host.startswith(('127.0.0.1', 'localhost', 'backend', 'nginx'))
] + [
    f"http://{host}" for host in hosts_list if host.startswith(('127.0.0.1', 'localhost'))
] + env.list('CSRF_TRUSTED_ORIGINS', default=[])

# ===================================
# CORS Settings (Production Advanced)
# ===================================
# Dynamic CORS configuration
CORS_ALLOWED_ORIGINS = [
    f"https://{host}" for host in ALLOWED_HOSTS 
    if not host.startswith(('127.0.0.1', 'localhost', 'backend', 'nginx'))
] + [
    f"http://{host}" for host in ALLOWED_HOSTS 
    if host.startswith(('127.0.0.1', 'localhost'))
] + env.list('CORS_ALLOWED_ORIGINS', default=[])

# إعدادات CORS متقدمة
CORS_ALLOW_CREDENTIALS = True
CORS_EXPOSE_HEADERS = ['Content-Range', 'X-Content-Range']
CORS_ALLOW_METHODS = [
    'DELETE',
    'GET',
    'OPTIONS',
    'PATCH',
    'POST',
    'PUT',
]
CORS_ALLOW_HEADERS = [
    'accept',
    'accept-encoding',
    'authorization',
    'content-type',
    'dnt',
    'origin',
    'user-agent',
    'x-csrftoken',
    'x-requested-with',
]

# ===================================
# Sentry Initialization
# ===================================
SENTRY_DSN = env('SENTRY_DSN', default=None)

if SENTRY_DSN:
    sentry_sdk.init(
        dsn=SENTRY_DSN,
        environment=env('SENTRY_ENVIRONMENT', default='production'),
        release=env('SENTRY_RELEASE', default='diwani@1.0.0'),

        integrations=[
            DjangoIntegration(
                transaction_style="url",
                middleware_spans=True,
                signals_spans=True,
                cache_spans=True,
            ),
            CeleryIntegration(
                monitor_beat_tasks=True,
                propagate_traces=True,
            ),
            RedisIntegration(),
            LoggingIntegration(
                level=None,
                event_level=None,
            ),
        ],

        # Performance Monitoring
        traces_sample_rate=env.float('SENTRY_TRACES_SAMPLE_RATE', default=0.1),
        profiles_sample_rate=env.float('SENTRY_PROFILES_SAMPLE_RATE', default=0.1),

        # Options
        send_default_pii=False,
        attach_stacktrace=True,
        request_bodies='medium',
        max_breadcrumbs=50,
        enable_tracing=True,

        # Filtering
        before_send=filter_sentry_events,
        before_send_transaction=filter_sentry_transactions,

        # Ignore specific errors
        ignore_errors=[
            'django.security.DisallowedHost',
            'django.core.exceptions.PermissionDenied',
            'rest_framework.exceptions.NotAuthenticated',
            'rest_framework.exceptions.AuthenticationFailed',
        ],
    )

# ===================================
# Google reCAPTCHA v3 Configuration
# ===================================
RECAPTCHA_SITE_KEY = env('RECAPTCHA_SITE_KEY', default=None)
RECAPTCHA_SECRET_KEY = env('RECAPTCHA_SECRET_KEY', default=None)
RECAPTCHA_PROJECT_ID = env('RECAPTCHA_PROJECT_ID', default=None)
RECAPTCHA_WAF_ENABLE = env.bool('RECAPTCHA_WAF_ENABLE', default=False)
RECAPTCHA_ALLOWED_HOSTS = env.list('RECAPTCHA_ALLOWED_HOSTS', default=[
    'diwanico.com',
    'www.diwanico.com',
    'localhost',
    '127.0.0.1',
])
RECAPTCHA_THRESHOLD = env.float('RECAPTCHA_THRESHOLD', default=0.5)  # Minimum score for v3

# ===================================
# Database Configuration
# ===================================
DATABASES = {
    'default': {
        'ENGINE': 'django.contrib.gis.db.backends.postgis',
        'NAME': env('POSTGRES_DB'),
        'USER': env('POSTGRES_USER'),
        'PASSWORD': env('POSTGRES_PASSWORD'),
        'HOST': env('DATABASE_HOST', default='db'),
        'PORT': env('DATABASE_PORT', default='5432'),
        'CONN_MAX_AGE': 600,
        'CONN_HEALTH_CHECKS': True,
        'OPTIONS': {
            'connect_timeout': 10,
            'options': '-c statement_timeout=30000 -c idle_in_transaction_session_timeout=10000',
            'sslmode': 'require' if not DEBUG else 'prefer',
        },
        'ATOMIC_REQUESTS': False,  # False للأداء الأفضل
        'TEST': {
            'NAME': 'test_diwani',
        },
    }
}

# ===================================
# Cache Configuration (Redis)
# ===================================
CACHES = {
    'default': {
        'BACKEND': 'django_redis.cache.RedisCache',
        'LOCATION': env('REDIS_URL'),
        'OPTIONS': {
            'CLIENT_CLASS': 'django_redis.client.DefaultClient',
            'SOCKET_CONNECT_TIMEOUT': 5,
            'SOCKET_TIMEOUT': 5,
            'RETRY_ON_TIMEOUT': True,
            'MAX_CONNECTIONS': 50,
            'CONNECTION_POOL_CLASS_KWARGS': {
                'max_connections': 50,
                'retry_on_timeout': True,
            },
            'SERIALIZER': 'django_redis.serializers.json.JSONSerializer',
            'COMPRESSOR': 'django_redis.compressors.zlib.ZlibCompressor',
            'IGNORE_EXCEPTIONS': True,
            'HEALTH_CHECK_INTERVAL': 30,
        },
        'KEY_PREFIX': f"diwani_prod_{env('ENVIRONMENT', default='production')}",
        'TIMEOUT': env.int('CACHE_TTL', default=300),
    },
    'sessions': {
        'BACKEND': 'django_redis.cache.RedisCache',
        'LOCATION': env('REDIS_URL').replace('/0', '/2'),  # Use DB 2 for sessions
        'OPTIONS': {
            'CLIENT_CLASS': 'django_redis.client.DefaultClient',
        },
        'KEY_PREFIX': 'diwani_session',
        'TIMEOUT': 86400,
    },
}

# Session Backend
SESSION_ENGINE = 'django.contrib.sessions.backends.cache'
SESSION_CACHE_ALIAS = 'sessions'

# ===================================
# Celery Configuration
# ===================================
CELERY_BROKER_URL = env('CELERY_BROKER_URL')
CELERY_RESULT_BACKEND = 'django-db'
CELERY_CACHE_BACKEND = 'default'
CELERY_TASK_ALWAYS_EAGER = False

# Celery Performance
CELERY_WORKER_PREFETCH_MULTIPLIER = 4
CELERY_TASK_ACKS_LATE = True
CELERY_TASK_REJECT_ON_WORKER_LOST = True

# Celery Beat
CELERY_BEAT_SCHEDULER = 'django_celery_beat.schedulers:DatabaseScheduler'

# ===================================
# Elasticsearch Configuration
# ===================================
ELASTICSEARCH_DSL = {
    'hosts': env('ELASTICSEARCH_HOSTS', default='http://elasticsearch:9200'),
    'http_auth': ('elastic', env('ELASTICSEARCH_PASSWORD', default='')),
    'timeout': 30,
    'retry_on_timeout': True,
    'max_retries': 3,
}
ELASTICSEARCH_DSL_AUTOSYNC = True
ELASTICSEARCH_ENABLED = True

# Static & Media Files
USE_STORAGE = env('USE_STORAGE', default=None)

# Critical guard: ensure cloud storage is configured for production
if not USE_STORAGE or USE_STORAGE not in ['s3', 'gcs']:
    from django.core.exceptions import ImproperlyConfigured
    raise ImproperlyConfigured(
        "CRITICAL SECURITY ERROR: Production must use Cloud Storage (s3 or gcs). "
        "Local filesystem storage is NOT permitted in production safe mode. "
        "Please set USE_STORAGE='s3' or 'gcs' in your environment variables."
    )

if USE_STORAGE == 's3':
    # AWS S3 Settings
    AWS_ACCESS_KEY_ID = env('AWS_ACCESS_KEY_ID')
    AWS_SECRET_ACCESS_KEY = env('AWS_SECRET_ACCESS_KEY')
    AWS_STORAGE_BUCKET_NAME = env('AWS_STORAGE_BUCKET_NAME')
    AWS_S3_REGION_NAME = env('AWS_S3_REGION_NAME', default='me-south-1')
    AWS_S3_CUSTOM_DOMAIN = env('AWS_S3_CUSTOM_DOMAIN', default=None)
    AWS_DEFAULT_ACL = 'public-read'
    AWS_S3_OBJECT_PARAMETERS = {
        'CacheControl': 'max-age=86400',
    }
    AWS_QUERYSTRING_AUTH = False

    # Static files
    STATICFILES_STORAGE = 'storages.backends.s3boto3.S3Boto3Storage'
    STATIC_URL = f'https://{AWS_S3_CUSTOM_DOMAIN}/static/' if AWS_S3_CUSTOM_DOMAIN else f'https://{AWS_STORAGE_BUCKET_NAME}.s3.amazonaws.com/static/'

    # Media files
    DEFAULT_FILE_STORAGE = 'storages.backends.s3boto3.S3Boto3Storage'
    MEDIA_URL = f'https://{AWS_S3_CUSTOM_DOMAIN}/media/' if AWS_S3_CUSTOM_DOMAIN else f'https://{AWS_STORAGE_BUCKET_NAME}.s3.amazonaws.com/media/'

elif USE_STORAGE == 'gcs':
    # Google Cloud Storage Settings
    GS_BUCKET_NAME = env('GS_BUCKET_NAME')
    GS_PROJECT_ID = env('GS_PROJECT_ID', default=None)
    GS_CREDENTIALS = env('GOOGLE_APPLICATION_CREDENTIALS', default=None)
    GS_DEFAULT_ACL = 'publicRead'
    GS_FILE_OVERWRITE = False
    
    # Static files (usually keep local for performance unless CDN is needed)
    STATIC_URL = '/static/'
    STATIC_ROOT = BASE_DIR / 'static'
    STATICFILES_STORAGE = 'whitenoise.storage.CompressedManifestStaticFilesStorage'
    
    # Media files
    DEFAULT_FILE_STORAGE = 'storages.backends.gcloud.GoogleCloudStorage'
    MEDIA_URL = f'https://storage.googleapis.com/{GS_BUCKET_NAME}/'
else:
    STATIC_URL = '/static/'
    STATIC_ROOT = BASE_DIR / 'static'
    MEDIA_URL = '/media/'
    MEDIA_ROOT = BASE_DIR / 'media'
    STATICFILES_STORAGE = 'whitenoise.storage.CompressedManifestStaticFilesStorage'

# ===================================
# Email Configuration
# ===================================
EMAIL_BACKEND = 'django.core.mail.backends.smtp.EmailBackend'
EMAIL_HOST = env('EMAIL_HOST', default='smtp.sendgrid.net')
EMAIL_PORT = env.int('EMAIL_PORT', default=587)
EMAIL_USE_TLS = True
EMAIL_USE_SSL = False
EMAIL_TIMEOUT = 30
EMAIL_SSL_KEYFILE = None
EMAIL_SSL_CERTFILE = None
EMAIL_HOST_USER = env('EMAIL_HOST_USER', default='apikey')
EMAIL_HOST_PASSWORD = env('EMAIL_HOST_PASSWORD', default='')
DEFAULT_FROM_EMAIL = env('DEFAULT_FROM_EMAIL', default='noreply@diwanico.com')
SERVER_EMAIL = env('SERVER_EMAIL', default='server@diwanico.com')

# إعدادات البريد الإضافية
EMAIL_SUBJECT_PREFIX = '[Diwani] '
EMAIL_USE_LOCALTIME = True
MANAGERS_EMAIL = env('MANAGERS_EMAIL', default='managers@diwanico.com')

# ===================================
# Logging Configuration (Production)
# ===================================
LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,
    'formatters': {
        'verbose': {
            'format': '%(levelname)s %(asctime)s %(module)s %(process)d %(thread)d %(message)s'
        },
        'json': {
            '()': 'pythonjsonlogger.jsonlogger.JsonFormatter',
            'format': '%(asctime)s %(levelname)s %(name)s %(message)s',
        },
    },
    'filters': {
        'require_debug_false': {
            '()': 'django.utils.log.RequireDebugFalse',
        },
    },
    'handlers': {
        'console': {
            'level': 'INFO',
            'class': 'logging.StreamHandler',
            'formatter': 'json',
        },
        'sentry': {
            'level': 'ERROR',
            'class': 'sentry_sdk.integrations.logging.EventHandler',
            'formatter': 'verbose',
        },
        'mail_admins': {
            'level': 'ERROR',
            'filters': ['require_debug_false'],
            'class': 'django.utils.log.AdminEmailHandler',
        },
    },
    'root': {
        'handlers': ['console', 'sentry'],
        'level': 'INFO',
    },
    'loggers': {
        'django': {
            'handlers': ['console'],
            'level': 'INFO',
            'propagate': False,
        },
        'django.request': {
            'handlers': ['console', 'sentry', 'mail_admins'],
            'level': 'ERROR',
            'propagate': False,
        },
        'django.security': {
            'handlers': ['console', 'sentry'],
            'level': 'WARNING',
            'propagate': False,
        },
        'celery': {
            'handlers': ['console', 'sentry'],
            'level': 'INFO',
            'propagate': False,
        },
        'apps': {
            'handlers': ['console', 'sentry'],
            'level': 'INFO',
            'propagate': False,
        },
        'apps.finance': {
            'handlers': ['console', 'sentry'],
            'level': 'WARNING',  # أهمية عالية للمعاملات المالية
            'propagate': False,
        },
    },
}

# ===================================
# Payment Configuration (Production)
# ===================================
TAP_PAYMENT_CONFIG = {
    'TEST_MODE': False,
    'PUBLIC_KEY': env('TAP_PUBLIC_KEY'),
    'SECRET_KEY': env('TAP_SECRET_KEY'),
    'WEBHOOK_SECRET': env('TAP_WEBHOOK_SECRET', default=''),
}

# ===================================
# ZATCA Configuration
# ===================================
ZATCA_CONFIG = {
    'ENVIRONMENT': 'production',
    'CERTIFICATE_PATH': env('ZATCA_CERTIFICATE_PATH', default=''),
    'PRIVATE_KEY_PATH': env('ZATCA_PRIVATE_KEY_PATH', default=''),
    'COMPLIANCE_REQUEST_ID': env('ZATCA_COMPLIANCE_REQUEST_ID', default=''),
    'PIH': env('ZATCA_PIH', default=''),  # Previous Invoice Hash
}

# ===================================
# Rate Limiting (Production)
# ===================================
RATE_LIMIT_CONFIG = {
    'ENABLED': True,
    'DEFAULT_LIMIT': '100/minute',
    'AUTH_LIMIT': '5/minute',
    'SEARCH_LIMIT': '60/minute',
    'PAYMENT_LIMIT': '10/minute',
    'WEBHOOK_LIMIT': '200/minute',
    'STORAGE': 'redis',
    'REDIS_URL': env('REDIS_URL'),
    'BURST_RATE': 1.5,  # السماح بنسبة زيادة مؤقتة
    'BURST_DURATION': 10,  # لمدة 10 ثواني
    'WS_MAX_AUTH_ATTEMPTS': 10,  # للـ WebSocket
}

# ===================================
# Admin Security
# ===================================
ADMIN_EMAILS = env.list('ADMIN_EMAILS', default=[env('ADMIN_EMAIL', default='contact@diwanico.com')])
ADMINS = [('Diwani Admin', email) for email in ADMIN_EMAILS]
MANAGERS = ADMINS

# ===================================
# Health Checks Configuration
# ===================================
HEALTH_CHECKS = {
    'DATABASE': 'direct',
    'CACHE': 'direct',  # Redis
    'CELERY': 'direct',
    'STORAGE': 'direct',  # S3/GCS
}

HEALTH_CHECK = {
    'DISK_USAGE_MAX': 90,  # تحذير عند 90%
    'MEMORY_MIN': 100,  # MB
    'LOAD_AVG_MAX': 5.0,
    'DATABASE_TIMEOUT': 3,
    'CACHE_TIMEOUT': 1,
}

# ===================================
# Feature Flags
# ===================================
FEATURE_FLAGS = {
    'ENABLE_NEW_PAYMENT_METHOD': env.bool('FF_NEW_PAYMENT', default=False),
    'ENABLE_ADVANCED_SEARCH': env.bool('FF_ADVANCED_SEARCH', default=True),
    'ENABLE_ZATCA_COMPLIANCE': env.bool('FF_ZATCA', default=True),
    'ENABLE_EMAIL_VERIFICATION': env.bool('FF_EMAIL_VERIFY', default=True),
    'ENABLE_TWO_FACTOR_AUTH': env.bool('FF_2FA', default=False),
    'ENABLE_AI_CHAT': env.bool('FF_AI_CHAT', default=True),
    'ENABLE_NOTIFICATIONS': env.bool('FF_NOTIFICATIONS', default=True),
}

# ===================================
# Temporary Files & Upload Settings
# ===================================
TEMP_DIR = BASE_DIR / 'temp'
TEMP_DIR.mkdir(exist_ok=True)

FILE_UPLOAD_MAX_MEMORY_SIZE = 2621440  # 2.5 MB
DATA_UPLOAD_MAX_MEMORY_SIZE = 10485760  # 10 MB
FILE_UPLOAD_TEMP_DIR = str(TEMP_DIR)
FILE_UPLOAD_PERMISSIONS = 0o644
FILE_UPLOAD_DIRECTORY_PERMISSIONS = 0o755

# ===================================
# Monitoring & Metrics
# ===================================
# Prometheus Metrics (if using django-prometheus)
PROMETHEUS_EXPORT_MIGRATIONS = False
PROMETHEUS_LATENCY_BUCKETS = (
    .01, .025, .05, .075, .1, .25, .5, .75, 
    1.0, 2.5, 5.0, 7.5, 10.0, 25.0, 50.0, 75.0, 
    float("inf")
)

# OpenTelemetry (Optional)
OTEL_PYTHON_DJANGO_INSTRUMENT = env.bool('OTEL_ENABLED', default=False)
OTEL_SERVICE_NAME = 'diwani-platform'
OTEL_EXPORTER_OTLP_ENDPOINT = env('OTEL_EXPORTER_OTLP_ENDPOINT', default=None)

# 2FA for Admin
OTP_TOTP_ISSUER = 'Diwani Platform'
