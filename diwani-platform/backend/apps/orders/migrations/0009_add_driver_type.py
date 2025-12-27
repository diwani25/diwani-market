# Generated manually - إضافة حقل driver_type لتمييز نوع السائق

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('orders', '0008_add_split_refund_models'),
    ]

    operations = [
        migrations.AddField(
            model_name='orderdelivery',
            name='driver_type',
            field=models.CharField(
                choices=[('internal', 'سائق المورد (أسطول خاص)'), ('external', 'سائق حر/شركة نقل (طرف ثالث)')],
                default='external',
                help_text='INTERNAL: سائق المورد (الأسطول الخاص) - المال للمورد. EXTERNAL: سائق حر/شركة نقل - المال للسائق.',
                max_length=20,
                verbose_name='نوع السائق'
            ),
        ),
    ]



