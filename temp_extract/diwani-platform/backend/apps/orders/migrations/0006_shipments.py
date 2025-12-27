"""
Migration: إضافة نظام الشحنات (Shipments)
==========================================

يدعم تقسيم الطلب الواحد إلى عدة شحنات
"""

from django.db import migrations, models
import django.db.models.deletion
import uuid
import django.contrib.gis.db.models.fields


class Migration(migrations.Migration):

    dependencies = [
        ('orders', '0004_order_inventory_reserved'),
        ('users', '0001_initial'),
    ]

    operations = [
        migrations.CreateModel(
            name='Shipment',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ('shipment_number', models.CharField(max_length=20, unique=True, verbose_name='رقم الشحنة')),
                ('external_driver_name', models.CharField(blank=True, max_length=100, verbose_name='اسم السائق الخارجي')),
                ('external_driver_phone', models.CharField(blank=True, max_length=20, verbose_name='هاتف السائق الخارجي')),
                ('external_driver_vehicle', models.CharField(blank=True, max_length=100, verbose_name='مركبة السائق الخارجي')),
                ('status', models.CharField(choices=[('pending', 'قيد الانتظار'), ('assigned', 'تم التعيين'), ('picked_up', 'تم الاستلام'), ('in_transit', 'في الطريق'), ('arrived', 'وصل الوجهة'), ('delivered', 'تم التسليم'), ('failed', 'فشل التوصيل'), ('cancelled', 'ملغي'), ('returned', 'مرتجع')], default='pending', max_length=20, verbose_name='الحالة')),
                ('items', models.JSONField(default=list, verbose_name='العناصر')),
                ('current_location', django.contrib.gis.db.models.fields.PointField(blank=True, null=True, srid=4326, verbose_name='الموقع الحالي')),
                ('last_location_update', models.DateTimeField(blank=True, null=True, verbose_name='آخر تحديث للموقع')),
                ('assigned_at', models.DateTimeField(blank=True, null=True, verbose_name='وقت التعيين')),
                ('picked_up_at', models.DateTimeField(blank=True, null=True, verbose_name='وقت الاستلام')),
                ('in_transit_at', models.DateTimeField(blank=True, null=True, verbose_name='وقت بدء النقل')),
                ('arrived_at', models.DateTimeField(blank=True, null=True, verbose_name='وقت الوصول')),
                ('delivered_at', models.DateTimeField(blank=True, null=True, verbose_name='وقت التسليم')),
                ('notes', models.TextField(blank=True, verbose_name='ملاحظات')),
                ('tracking_number', models.CharField(blank=True, max_length=50, unique=True, verbose_name='رقم التتبع')),
                ('created_at', models.DateTimeField(auto_now_add=True, verbose_name='تاريخ الإنشاء')),
                ('updated_at', models.DateTimeField(auto_now=True, verbose_name='تاريخ التحديث')),
                ('driver', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='shipments', to='users.user', verbose_name='السائق')),
                ('order', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='shipments', to='orders.order', verbose_name='الطلب')),
            ],
            options={
                'verbose_name': 'شحنة',
                'verbose_name_plural': 'شحنات',
                'ordering': ['-created_at'],
            },
        ),
        migrations.CreateModel(
            name='ShipmentItem',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ('quantity', models.PositiveIntegerField(verbose_name='الكمية')),
                ('created_at', models.DateTimeField(auto_now_add=True, verbose_name='تاريخ الإنشاء')),
                ('order_item', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='shipment_items', to='orders.orderitem', verbose_name='عنصر الطلب')),
                ('shipment', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='shipment_items', related_query_name='shipment_item', to='orders.shipment', verbose_name='الشحنة')),
            ],
            options={
                'verbose_name': 'عنصر الشحنة',
                'verbose_name_plural': 'عناصر الشحنات',
                'unique_together': {('shipment', 'order_item')},
            },
        ),
        migrations.AddIndex(
            model_name='shipment',
            index=models.Index(fields=['order', 'status'], name='orders_ship_order_i_idx'),
        ),
        migrations.AddIndex(
            model_name='shipment',
            index=models.Index(fields=['driver', 'status'], name='orders_ship_driver__idx'),
        ),
        migrations.AddIndex(
            model_name='shipment',
            index=models.Index(fields=['shipment_number'], name='orders_ship_shipmen_idx'),
        ),
    ]

