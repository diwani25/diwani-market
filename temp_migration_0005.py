# Generated manually for Master Catalog System
# =============================================
# منصة ديواني - نظام الكتالوج الموحد
# Diwani Platform - Master Catalog System
# =============================================

from django.db import migrations, models
import django.db.models.deletion
import uuid


class Migration(migrations.Migration):

    dependencies = [
        ('products', '0004_add_stock_quantity_check_constraint'),
    ]

    operations = [
        # MasterProduct
        migrations.CreateModel(
            name='MasterProduct',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ('name', models.CharField(max_length=200, verbose_name='اسم المنتج')),
                ('name_en', models.CharField(blank=True, max_length=200, verbose_name='الاسم بالإنجليزية')),
                ('slug', models.SlugField(blank=True, max_length=220, unique=True, verbose_name='الرابط')),
                ('short_description', models.CharField(blank=True, max_length=300, verbose_name='وصف قصير')),
                ('description', models.TextField(blank=True, verbose_name='الوصف الكامل')),
                ('image', models.ImageField(blank=True, upload_to='master_products/', verbose_name='الصورة الرئيسية')),
                ('brand', models.CharField(blank=True, max_length=100, verbose_name='الماركة')),
                ('manufacturer', models.CharField(blank=True, max_length=100, verbose_name='الشركة المصنعة')),
                ('standard_unit', models.CharField(default='piece', max_length=20, verbose_name='الوحدة القياسية')),
                ('is_active', models.BooleanField(default=True, verbose_name='نشط')),
                ('is_verified', models.BooleanField(default=False, verbose_name='موثق')),
                ('linked_products_count', models.PositiveIntegerField(default=0, verbose_name='عدد المنتجات المرتبطة')),
                ('created_at', models.DateTimeField(auto_now_add=True, verbose_name='تاريخ الإنشاء')),
                ('updated_at', models.DateTimeField(auto_now=True, verbose_name='تاريخ التحديث')),
                ('category', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='master_products', to='products.category', verbose_name='القسم')),
            ],
            options={
                'verbose_name': 'منتج قياسي',
                'verbose_name_plural': 'المنتجات القياسية',
                'ordering': ['name'],
            },
        ),
        migrations.AddIndex(
            model_name='masterproduct',
            index=models.Index(fields=['category', 'is_active'], name='products_ma_categor_idx'),
        ),
        migrations.AddIndex(
            model_name='masterproduct',
            index=models.Index(fields=['slug'], name='products_ma_slug_idx'),
        ),
        
        # CategoryAttribute
        migrations.CreateModel(
            name='CategoryAttribute',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ('name', models.CharField(max_length=100, verbose_name='اسم السمة')),
                ('name_en', models.CharField(blank=True, max_length=100, verbose_name='الاسم بالإنجليزية')),
                ('description', models.TextField(blank=True, verbose_name='الوصف')),
                ('attribute_type', models.CharField(choices=[('text', 'نص حر'), ('select', 'اختيار من قائمة'), ('multi_select', 'اختيار متعدد'), ('number', 'رقم'), ('boolean', 'نعم/لا'), ('date', 'تاريخ')], default='select', max_length=20, verbose_name='نوع السمة')),
                ('is_required', models.BooleanField(default=False, verbose_name='إجباري')),
                ('is_filterable', models.BooleanField(default=True, verbose_name='قابل للفلترة')),
                ('is_searchable', models.BooleanField(default=False, verbose_name='قابل للبحث')),
                ('sort_order', models.PositiveIntegerField(default=0, verbose_name='الترتيب')),
                ('is_active', models.BooleanField(default=True, verbose_name='نشط')),
                ('created_at', models.DateTimeField(auto_now_add=True, verbose_name='تاريخ الإنشاء')),
                ('updated_at', models.DateTimeField(auto_now=True, verbose_name='تاريخ التحديث')),
                ('category', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='attributes', to='products.category', verbose_name='القسم')),
            ],
            options={
                'verbose_name': 'سمة الفئة',
                'verbose_name_plural': 'سمات الفئات',
                'ordering': ['sort_order', 'name'],
                'unique_together': {('category', 'name')},
            },
        ),
        
        # AttributeTemplate
        migrations.CreateModel(
            name='AttributeTemplate',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ('value', models.CharField(max_length=200, verbose_name='القيمة')),
                ('value_en', models.CharField(blank=True, max_length=200, verbose_name='القيمة بالإنجليزية')),
                ('sort_order', models.PositiveIntegerField(default=0, verbose_name='الترتيب')),
                ('is_active', models.BooleanField(default=True, verbose_name='نشط')),
                ('created_at', models.DateTimeField(auto_now_add=True, verbose_name='تاريخ الإنشاء')),
                ('attribute', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='templates', to='products.categoryattribute', verbose_name='السمة')),
            ],
            options={
                'verbose_name': 'قالب قيمة',
                'verbose_name_plural': 'قوالب القيم',
                'ordering': ['sort_order', 'value'],
                'unique_together': {('attribute', 'value')},
            },
        ),
        
        # MasterProductSpecification
        migrations.CreateModel(
            name='MasterProductSpecification',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ('value', models.CharField(max_length=200, verbose_name='القيمة')),
                ('unit', models.CharField(blank=True, max_length=50, verbose_name='الوحدة')),
                ('sort_order', models.PositiveIntegerField(default=0, verbose_name='الترتيب')),
                ('attribute', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='master_specifications', to='products.categoryattribute', verbose_name='السمة')),
                ('master_product', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='specifications', to='products.masterproduct', verbose_name='المنتج القياسي')),
            ],
            options={
                'verbose_name': 'مواصفة منتج قياسي',
                'verbose_name_plural': 'مواصفات المنتجات القياسية',
                'ordering': ['sort_order'],
                'unique_together': {('master_product', 'attribute')},
            },
        ),
        
        # MasterProductLink
        migrations.CreateModel(
            name='MasterProductLink',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ('auto_sync', models.BooleanField(default=True, help_text='تحديث المواصفات تلقائياً عند تحديث المنتج القياسي', verbose_name='مزامنة تلقائية')),
                ('linked_at', models.DateTimeField(auto_now_add=True, verbose_name='تاريخ الربط')),
                ('synced_at', models.DateTimeField(auto_now=True, verbose_name='آخر مزامنة')),
                ('master_product', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='vendor_links', to='products.masterproduct', verbose_name='المنتج القياسي')),
                ('vendor_product', models.OneToOneField(on_delete=django.db.models.deletion.CASCADE, related_name='master_link', to='products.product', verbose_name='منتج المورد')),
            ],
            options={
                'verbose_name': 'ربط منتج قياسي',
                'verbose_name_plural': 'روابط المنتجات القياسية',
            },
        ),
        migrations.AddIndex(
            model_name='masterproductlink',
            index=models.Index(fields=['master_product', 'auto_sync'], name='products_ma_master__idx'),
        ),
    ]



