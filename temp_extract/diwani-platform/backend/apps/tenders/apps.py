from django.apps import AppConfig


class TendersConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'apps.tenders'
    verbose_name = 'المناقصات'
    
    def ready(self):
        """تهيئة التطبيق"""
        try:
            from . import signals  # noqa
        except ImportError:
            pass


