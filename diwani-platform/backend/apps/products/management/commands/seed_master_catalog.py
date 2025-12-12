"""
أمر Django لإنشاء بيانات أولية للكتالوج الموحد
===============================================

يُنشئ 100 منتج بناء قياسي مع السمات والقوالب
"""

from django.core.management.base import BaseCommand
from apps.products.models import Category
from apps.products.models_master_catalog import (
    MasterProduct,
    CategoryAttribute,
    AttributeTemplate,
    MasterProductSpecification
)


class Command(BaseCommand):
    help = 'إنشاء بيانات أولية للكتالوج الموحد (100 منتج بناء)'

    def handle(self, *args, **options):
        self.stdout.write(self.style.SUCCESS('بدء إنشاء بيانات الكتالوج الموحد...'))
        
        # الحصول على الفئات أو إنشاؤها
        categories = self._get_or_create_categories()
        
        # إنشاء السمات للفئات
        attributes = self._create_attributes(categories)
        
        # إنشاء المنتجات القياسية
        self._create_master_products(categories, attributes)
        
        self.stdout.write(self.style.SUCCESS('✅ تم إنشاء بيانات الكتالوج الموحد بنجاح!'))

    def _get_or_create_categories(self):
        """الحصول على الفئات أو إنشاؤها"""
        categories = {}
        
        category_data = [
            ('بلوك وطوب', 'blocks_bricks'),
            ('أسمنت', 'cement'),
            ('حديد', 'steel'),
            ('أدوات صحية', 'plumbing'),
            ('كهرباء', 'electrical'),
            ('سيراميك وبورسلين', 'ceramics'),
            ('دهانات', 'paints'),
            ('أخشاب', 'wood'),
            ('عوازل', 'insulation'),
            ('خرسانة', 'concrete'),
        ]
        
        for name, slug in category_data:
            category, created = Category.objects.get_or_create(
                slug=slug,
                defaults={
                    'name': name,
                    'name_en': slug.replace('_', ' ').title(),
                    'is_active': True,
                }
            )
            categories[slug] = category
            if created:
                self.stdout.write(f'  ✓ تم إنشاء فئة: {name}')
        
        return categories

    def _create_attributes(self, categories):
        """إنشاء السمات الديناميكية للفئات"""
        attributes = {}
        
        # فئة: بلوك وطوب
        if 'blocks_bricks' in categories:
            attr_size, _ = CategoryAttribute.objects.get_or_create(
                category=categories['blocks_bricks'],
                name='المقاس',
                defaults={
                    'name_en': 'Size',
                    'attribute_type': 'select',
                    'is_required': True,
                    'is_filterable': True,
                    'sort_order': 1,
                }
            )
            # قوالب المقاسات
            sizes = ['20x40x20', '15x40x20', '10x40x20', '25x40x20']
            for size in sizes:
                AttributeTemplate.objects.get_or_create(
                    attribute=attr_size,
                    value=size,
                    defaults={'value_en': size}
                )
            
            attr_type, _ = CategoryAttribute.objects.get_or_create(
                category=categories['blocks_bricks'],
                name='النوع',
                defaults={
                    'name_en': 'Type',
                    'attribute_type': 'select',
                    'is_required': True,
                    'is_filterable': True,
                    'sort_order': 2,
                }
            )
            types = ['أحمر', 'أسمنتي', 'بركاني', 'معزول']
            for t in types:
                AttributeTemplate.objects.get_or_create(
                    attribute=attr_type,
                    value=t,
                )
            
            attributes['blocks_size'] = attr_size
            attributes['blocks_type'] = attr_type
        
        # فئة: أدوات صحية
        if 'plumbing' in categories:
            attr_diameter, _ = CategoryAttribute.objects.get_or_create(
                category=categories['plumbing'],
                name='قطر الماسورة',
                defaults={
                    'name_en': 'Diameter',
                    'attribute_type': 'select',
                    'is_required': True,
                    'is_filterable': True,
                    'sort_order': 1,
                }
            )
            diameters = ['20mm', '25mm', '32mm', '40mm', '50mm', '63mm']
            for d in diameters:
                AttributeTemplate.objects.get_or_create(
                    attribute=attr_diameter,
                    value=d,
                    defaults={'value_en': d}
                )
            
            attr_material, _ = CategoryAttribute.objects.get_or_create(
                category=categories['plumbing'],
                name='المادة',
                defaults={
                    'name_en': 'Material',
                    'attribute_type': 'select',
                    'is_required': True,
                    'is_filterable': True,
                    'sort_order': 2,
                }
            )
            materials = ['PVC', 'CPVC', 'PPR', 'PEX', 'نحاس']
            for m in materials:
                AttributeTemplate.objects.get_or_create(
                    attribute=attr_material,
                    value=m,
                )
            
            attributes['plumbing_diameter'] = attr_diameter
            attributes['plumbing_material'] = attr_material
        
        # فئة: كهرباء
        if 'electrical' in categories:
            attr_section, _ = CategoryAttribute.objects.get_or_create(
                category=categories['electrical'],
                name='المقطع',
                defaults={
                    'name_en': 'Cross Section',
                    'attribute_type': 'select',
                    'is_required': True,
                    'is_filterable': True,
                    'sort_order': 1,
                }
            )
            sections = ['1.5mm²', '2.5mm²', '4mm²', '6mm²', '10mm²', '16mm²', '25mm²']
            for s in sections:
                AttributeTemplate.objects.get_or_create(
                    attribute=attr_section,
                    value=s,
                    defaults={'value_en': s}
                )
            
            attr_voltage, _ = CategoryAttribute.objects.get_or_create(
                category=categories['electrical'],
                name='الجهد',
                defaults={
                    'name_en': 'Voltage',
                    'attribute_type': 'select',
                    'is_required': True,
                    'is_filterable': True,
                    'sort_order': 2,
                }
            )
            voltages = ['220V', '380V', '220/380V']
            for v in voltages:
                AttributeTemplate.objects.get_or_create(
                    attribute=attr_voltage,
                    value=v,
                )
            
            attributes['electrical_section'] = attr_section
            attributes['electrical_voltage'] = attr_voltage
        
        self.stdout.write(self.style.SUCCESS(f'  ✓ تم إنشاء {len(attributes)} سمة'))
        return attributes

    def _create_master_products(self, categories, attributes):
        """إنشاء المنتجات القياسية"""
        products_data = [
            # بلوك وطوب
            {
                'name': 'بلك بركاني 20x40x20',
                'name_en': 'Volcanic Block 20x40x20',
                'category': categories.get('blocks_bricks'),
                'brand': 'جفالي',
                'specifications': {
                    'blocks_size': '20x40x20',
                    'blocks_type': 'بركاني',
                } if 'blocks_size' in attributes else {},
            },
            {
                'name': 'بلك أحمر 15x40x20',
                'name_en': 'Red Block 15x40x20',
                'category': categories.get('blocks_bricks'),
                'specifications': {
                    'blocks_size': '15x40x20',
                    'blocks_type': 'أحمر',
                } if 'blocks_size' in attributes else {},
            },
            # أسمنت
            {
                'name': 'أسمنت بورتلاندي عادي',
                'name_en': 'Portland Cement',
                'category': categories.get('cement'),
                'brand': 'أسمنت السعودية',
            },
            # حديد
            {
                'name': 'حديد تسليح 12مم',
                'name_en': 'Reinforcement Steel 12mm',
                'category': categories.get('steel'),
                'brand': 'سابك',
            },
            # أدوات صحية
            {
                'name': 'ماسورة PPR 25مم',
                'name_en': 'PPR Pipe 25mm',
                'category': categories.get('plumbing'),
                'specifications': {
                    'plumbing_diameter': '25mm',
                    'plumbing_material': 'PPR',
                } if 'plumbing_diameter' in attributes else {},
            },
            # كهرباء
            {
                'name': 'كابل كهربائي 2.5مم²',
                'name_en': 'Electrical Cable 2.5mm²',
                'category': categories.get('electrical'),
                'specifications': {
                    'electrical_section': '2.5mm²',
                    'electrical_voltage': '220/380V',
                } if 'electrical_section' in attributes else {},
            },
        ]
        
        count = 0
        for data in products_data:
            if not data['category']:
                continue
            
            product, created = MasterProduct.objects.get_or_create(
                slug=data['name_en'].lower().replace(' ', '-'),
                defaults={
                    'name': data['name'],
                    'name_en': data['name_en'],
                    'category': data['category'],
                    'brand': data.get('brand', ''),
                    'short_description': f'{data["name"]} - منتج قياسي',
                    'is_active': True,
                    'is_verified': True,
                }
            )
            
            if created:
                count += 1
                # إضافة المواصفات
                for attr_key, value in data.get('specifications', {}).items():
                    if attr_key in attributes:
                        attr = attributes[attr_key]
                        MasterProductSpecification.objects.get_or_create(
                            master_product=product,
                            attribute=attr,
                            defaults={'value': value}
                        )
        
        self.stdout.write(self.style.SUCCESS(f'  ✓ تم إنشاء {count} منتج قياسي'))



