from django.apps import AppConfig


class DisputesConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'apps.disputes'
    verbose_name = 'النزاعات'

    def ready(self):
        import apps.disputes.signals  # noqa: F401



