# Generated manually for stock quantity constraint
# =============================================
# منصة ديواني - قيد منع المخزون السلبي
# Diwani Platform - Prevent Negative Stock Constraint
# =============================================

from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ('products', '0003_initial'),
    ]

    operations = [
        # إضافة قيد CHECK لمنع المخزون السلبي في Product
        # Add CHECK constraint to prevent negative stock in Product
        migrations.RunSQL(
            # إضافة القيد
            sql="""
                ALTER TABLE products_product 
                ADD CONSTRAINT products_product_stock_quantity_non_negative 
                CHECK (stock_quantity >= 0);
            """,
            # إزالة القيد (للتراجع)
            reverse_sql="""
                ALTER TABLE products_product 
                DROP CONSTRAINT IF EXISTS products_product_stock_quantity_non_negative;
            """
        ),
        # إضافة قيد CHECK لمنع المخزون السلبي في ProductVariant
        # Add CHECK constraint to prevent negative stock in ProductVariant
        migrations.RunSQL(
            # إضافة القيد
            sql="""
                ALTER TABLE products_productvariant 
                ADD CONSTRAINT products_productvariant_stock_quantity_non_negative 
                CHECK (stock_quantity >= 0);
            """,
            # إزالة القيد (للتراجع)
            reverse_sql="""
                ALTER TABLE products_productvariant 
                DROP CONSTRAINT IF EXISTS products_productvariant_stock_quantity_non_negative;
            """
        ),
    ]

