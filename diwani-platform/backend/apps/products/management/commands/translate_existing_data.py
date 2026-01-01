"""
Management Command: Translate Existing Data
============================================

Translates all existing products and categories to English.
Run once to populate name_en fields for existing data.
"""

from django.core.management.base import BaseCommand
from apps.products.models import Product, Category
from apps.core.translation_service import translation_service


class Command(BaseCommand):
    help = 'Translate all existing products and categories to English'

    def add_arguments(self, parser):
        parser.add_argument(
            '--dry-run',
            action='store_true',
            help='Show what would be translated without actually translating',
        )

    def handle(self, *args, **options):
        dry_run = options['dry_run']
        
        if dry_run:
            self.stdout.write(self.style.WARNING('DRY RUN MODE - No changes will be made'))
        
        # Translate Categories
        self.stdout.write('\n' + '='*60)
        self.stdout.write(self.style.SUCCESS('TRANSLATING CATEGORIES'))
        self.stdout.write('='*60 + '\n')
        
        categories = Category.objects.filter(name_en__isnull=True) | Category.objects.filter(name_en='')
        total_cats = categories.count()
        self.stdout.write(f"Found {total_cats} categories to translate\n")
        
        for i, cat in enumerate(categories, 1):
            self.stdout.write(f"[{i}/{total_cats}] Translating category...")
            self.stdout.write(f"  AR: {cat.name}")
            
            if not dry_run:
                # Translate name
                if cat.name and not cat.name_en:
                    cat.name_en = translation_service.translate_ar_to_en(cat.name)
                    self.stdout.write(f"  EN: {cat.name_en}")
                
                # Translate description
                if cat.description and not cat.description_en:
                    cat.description_en = translation_service.translate_ar_to_en(cat.description)
                    self.stdout.write(f"  Description translated: {len(cat.description_en)} chars")
                
                cat.save()
                self.stdout.write(self.style.SUCCESS('  ✓ Saved\n'))
            else:
                self.stdout.write(self.style.WARNING('  (Would translate in real run)\n'))
        
        # Translate Products
        self.stdout.write('\n' + '='*60)
        self.stdout.write(self.style.SUCCESS('TRANSLATING PRODUCTS'))
        self.stdout.write('='*60 + '\n')
        
        products = Product.objects.filter(name_en__isnull=True) | Product.objects.filter(name_en='')
        total_prods = products.count()
        self.stdout.write(f"Found {total_prods} products to translate\n")
        
        for i, prod in enumerate(products, 1):
            self.stdout.write(f"[{i}/{total_prods}] Translating product...")
            self.stdout.write(f"  AR: {prod.name}")
            
            if not dry_run:
                # Translate name
                if prod.name and not prod.name_en:
                    prod.name_en = translation_service.translate_ar_to_en(prod.name)
                    self.stdout.write(f"  EN: {prod.name_en}")
                
                # Translate description
                if prod.description and not prod.description_en:
                    prod.description_en = translation_service.translate_ar_to_en(prod.description)
                    self.stdout.write(f"  Description translated: {len(prod.description_en)} chars")
                
                # Translate short description
                if prod.short_description and not prod.short_description_en:
                    prod.short_description_en = translation_service.translate_ar_to_en(prod.short_description)
                    self.stdout.write(f"  Short description translated: {len(prod.short_description_en)} chars")
                
                prod.save()
                self.stdout.write(self.style.SUCCESS('  ✓ Saved\n'))
            else:
                self.stdout.write(self.style.WARNING('  (Would translate in real run)\n'))
        
        # Summary
        self.stdout.write('\n' + '='*60)
        if dry_run:
            self.stdout.write(self.style.WARNING('DRY RUN COMPLETE'))
            self.stdout.write(f"\nWould translate:")
            self.stdout.write(f"  - {total_cats} categories")
            self.stdout.write(f"  - {total_prods} products")
            self.stdout.write(f"\nRun without --dry-run to actually translate")
        else:
            self.stdout.write(self.style.SUCCESS('✅ TRANSLATION COMPLETE!'))
            self.stdout.write(f"\nTranslated:")
            self.stdout.write(f"  - {total_cats} categories")
            self.stdout.write(f"  - {total_prods} products")
        self.stdout.write('='*60 + '\n')
