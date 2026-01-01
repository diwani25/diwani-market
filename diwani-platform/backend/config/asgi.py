"""
ASGI config for Diwani Platform

يوفر تكوين ASGI لـ:
- HTTP requests (Django)
- WebSocket connections (Channels)
"""

import os
import json
import logging
from datetime import datetime
from urllib.parse import parse_qs

# تهيئة Django settings
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings.base')

# استيراد Django أولاً
import django
django.setup()

from channels.auth import AuthMiddlewareStack
from channels.routing import ProtocolTypeRouter, URLRouter
from channels.security.websocket import AllowedHostsOriginValidator
from django.core.asgi import get_asgi_application
from django.contrib.auth import get_user_model
from django.contrib.auth.models import AnonymousUser
from asgiref.sync import sync_to_async

# تهيئة Django ASGI app
django_asgi_app = get_asgi_application()

# استيراد routing بعد تهيئة Django
from apps.realtime.routing import websocket_urlpatterns


class DebugLogger:
    """نظام تسجيل منظم للـ Debug"""
    _instance = None
    
    @classmethod
    def get_instance(cls):
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance
    
    def __init__(self):
        from django.conf import settings
        self.log_file = os.path.join(settings.BASE_DIR, 'logs', 'websocket_debug.log')
        self.enabled = settings.DEBUG
    
    def log_websocket_event(self, event_data):
        if not self.enabled:
            return
        
        log_entry = {
            'timestamp': datetime.now().isoformat(),
            'event_type': 'websocket_auth',
            **event_data
        }
        
        try:
            os.makedirs(os.path.dirname(self.log_file), exist_ok=True)
            with open(self.log_file, 'a', encoding='utf-8') as f:
                f.write(json.dumps(log_entry, ensure_ascii=False) + '\n')
        except Exception:
            pass  # فشل صامت للـ debug logging


class JWTAuthMiddleware:
    """
    Middleware للمصادقة عبر JWT في WebSocket

    يستخرج التوكن من:
    - Query string: ?token=xxx
    - Sec-WebSocket-Protocol header
    - Authorization header (Bearer token)
    
    مع دعم rate limiting وتسجيل محسّن
    """

    def __init__(self, app):
        self.app = app
        self.logger = self.setup_logger()
        self.debug_logger = DebugLogger.get_instance()

    def setup_logger(self):
        """إعداد نظام تسجيل مخصص للمصادقة"""
        logger = logging.getLogger('websocket.auth')
        if not logger.handlers:
            try:
                from django.conf import settings
                log_dir = os.path.join(settings.BASE_DIR, 'logs')
                os.makedirs(log_dir, exist_ok=True)
                
                handler = logging.FileHandler(os.path.join(log_dir, 'websocket_auth.log'))
                formatter = logging.Formatter('%(asctime)s - %(levelname)s - %(message)s')
                handler.setFormatter(formatter)
                logger.addHandler(handler)
                logger.setLevel(logging.INFO)
            except Exception as e:
                # إذا فشل إنشاء ملف السجل، استخدم console logging
                console_handler = logging.StreamHandler()
                console_handler.setFormatter(logging.Formatter('%(asctime)s - %(levelname)s - %(message)s'))
                logger.addHandler(console_handler)
                logger.setLevel(logging.WARNING)
                logger.warning(f"Could not create file logger: {e}")
        return logger
    
    def _get_client_ip(self, scope):
        """استخراج عنوان IP للعميل"""
        headers = dict(scope.get('headers', []))
        if b'x-forwarded-for' in headers:
            return headers[b'x-forwarded-for'].decode().split(',')[0].strip()
        elif b'x-real-ip' in headers:
            return headers[b'x-real-ip'].decode()
        else:
            client = scope.get('client')
            return client[0] if client else None
    
    async def _check_rate_limit(self, client_ip):
        """التحقق من rate limiting"""
        from django.core.cache import cache
        from django.conf import settings
        
        cache_key = f'ws_auth_attempts:{client_ip}'
        max_attempts = getattr(settings, 'WS_MAX_AUTH_ATTEMPTS', 10)
        
        # استخدام sync_to_async للتعامل مع cache
        get_cache = sync_to_async(cache.get, thread_sensitive=False)
        set_cache = sync_to_async(cache.set, thread_sensitive=False)
        
        attempts = await get_cache(cache_key, 0)
        if attempts >= max_attempts:
            return False
        
        await set_cache(cache_key, attempts + 1, timeout=60)
        return True

    async def __call__(self, scope, receive, send):
        User = get_user_model()

        # استخراج التوكن
        token = None

        # من query string
        query_string = scope.get('query_string', b'').decode()
        params = parse_qs(query_string)
        if 'token' in params:
            token = params['token'][0]

        # من headers (محسّن)
        if not token:
            headers = dict(scope.get('headers', []))
            
            # من Sec-WebSocket-Protocol
            protocol_header = headers.get(b'sec-websocket-protocol')
            if protocol_header:
                protocols = [p.strip() for p in protocol_header.decode().split(',')]
                for protocol in protocols:
                    if protocol.startswith('access_token.'):
                        token = protocol[13:]  # إزالة "access_token."
                        break
            
            # من Authorization header (دعم إضافي)
            if not token:
                auth_header = headers.get(b'authorization')
                if auth_header:
                    auth_header = auth_header.decode()
                    if auth_header.startswith('Bearer '):
                        token = auth_header[7:]

        # Rate limiting للحماية
        client_ip = self._get_client_ip(scope)
        if client_ip and not await self._check_rate_limit(client_ip):
            self.logger.warning(f"Rate limit exceeded for IP: {client_ip}")
            # يمكن إغلاق الاتصال هنا إذا لزم
        
        # التحقق من التوكن
        user = AnonymousUser()
        if token:
            try:
                # استيراد AccessToken (يمكن نقله لأعلى الملف إذا كان ninja_jwt مثبت دائماً)
                from ninja_jwt.tokens import AccessToken
                
                access_token = AccessToken(token)
                user_id = access_token.get('user_id')
                user = await User.objects.filter(
                    id=user_id,
                    is_active=True,
                ).afirst()
                if not user:
                    self.logger.warning(f"User ID {user_id} not found or inactive")
                    user = AnonymousUser()
                else:
                    self.logger.info(f"User {user.id} authenticated via WebSocket")
            except Exception as e:
                self.logger.error(f"Token validation failed: {e}")
                user = AnonymousUser()

        scope['user'] = user
        
        # تسجيل حدث المصادقة بالنظام المحسّن
        self.debug_logger.log_websocket_event({
            'has_token': token is not None,
            'user_id': str(user.id) if hasattr(user, 'id') and not user.is_anonymous else None,
            'is_anonymous': user.is_anonymous if hasattr(user, 'is_anonymous') else True,
            'path': scope.get('path', ''),
            'client_ip': client_ip,
            'query_string': query_string,
            'auth_method': 'query_string' if 'token' in params else 'header' if token else None
        })
        return await self.app(scope, receive, send)


application = ProtocolTypeRouter({
    # HTTP -> Django
    "http": django_asgi_app,

    # WebSocket -> Channels
    "websocket": AllowedHostsOriginValidator(
        JWTAuthMiddleware(
            AuthMiddlewareStack(
                URLRouter(websocket_urlpatterns)
            )
        )
    ),
})
