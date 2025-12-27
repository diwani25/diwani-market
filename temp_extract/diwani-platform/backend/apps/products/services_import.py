"""
خدمات استيراد المنتجات
=======================

استيراد المنتجات من:
- ملفات Excel/CSV
- مسح ذكي بالذكاء الاصطناعي (OCR)
- نسخ من منتجات موجودة
"""

import io
import json
import logging
import base64
from typing import List, Dict, Any, Optional, Tuple
from decimal import Decimal
from uuid import UUID

from django.conf import settings
from django.core.files.uploadedfile import UploadedFile
from django.db import transaction

from .models import (
    Product,
    ProductImage,
    ProductSpecification,
    Category,
    ProductStatus,
    ProductType,
    PricingType,
)

logger = logging.getLogger(__name__)


# =============================================
# خدمة استيراد Excel
# =============================================

class ExcelImportService:
    """
    استيراد المنتجات من ملفات Excel/CSV
    
    الأعمدة المدعومة:
    - الاسم (مطلوب)
    - السعر (مطلوب)
    - الوصف
    - الفئة
    - الكمية
    - الوحدة
    - المواصفات (JSON)
    """
    
    REQUIRED_COLUMNS = ['الاسم', 'السعر']
    OPTIONAL_COLUMNS = ['الوصف', 'الفئة', 'الكمية', 'الوحدة', 'المواصفات', 'صورة_url']
    
    # English column names mapping
    COLUMN_MAPPING = {
        'name': 'الاسم',
        'price': 'السعر',
        'description': 'الوصف',
        'category': 'الفئة',
        'quantity': 'الكمية',
        'stock': 'الكمية',
        'unit': 'الوحدة',
        'specifications': 'المواصفات',
        'specs': 'المواصفات',
        'image': 'صورة_url',
        'image_url': 'صورة_url',
    }
    
    def __init__(self, vendor):
        self.vendor = vendor
        self.errors = []
        self.warnings = []
        self.imported_count = 0
        self.skipped_count = 0
    
    def import_from_file(self, file: UploadedFile) -> Dict[str, Any]:
        """
        استيراد المنتجات من ملف Excel أو CSV
        """
        try:
            # تحديد نوع الملف
            filename = file.name.lower()
            
            if filename.endswith('.csv'):
                return self._import_csv(file)
            elif filename.endswith(('.xlsx', '.xls')):
                return self._import_excel(file)
            else:
                return {
                    'success': False,
                    'error': 'نوع الملف غير مدعوم. استخدم Excel (.xlsx, .xls) أو CSV (.csv)',
                }
        except Exception as e:
            logger.error(f"Error importing products: {e}")
            return {
                'success': False,
                'error': f'خطأ في قراءة الملف: {str(e)}',
            }
    
    def _import_csv(self, file: UploadedFile) -> Dict[str, Any]:
        """استيراد من CSV"""
        import csv
        
        content = file.read().decode('utf-8-sig')  # Handle BOM
        reader = csv.DictReader(io.StringIO(content))
        
        # تحويل أسماء الأعمدة
        rows = []
        for row in reader:
            normalized_row = self._normalize_columns(row)
            rows.append(normalized_row)
        
        return self._process_rows(rows)
    
    def _import_excel(self, file: UploadedFile) -> Dict[str, Any]:
        """استيراد من Excel"""
        try:
            import openpyxl
        except ImportError:
            return {
                'success': False,
                'error': 'مكتبة openpyxl غير مثبتة. يرجى تثبيتها لدعم ملفات Excel.',
            }
        
        workbook = openpyxl.load_workbook(io.BytesIO(file.read()))
        sheet = workbook.active
        
        # قراءة العناوين
        headers = [cell.value for cell in sheet[1]]
        normalized_headers = [self._normalize_column_name(h) for h in headers if h]
        
        # قراءة الصفوف
        rows = []
        for row in sheet.iter_rows(min_row=2, values_only=True):
            if any(cell is not None for cell in row):
                row_dict = {}
                for i, value in enumerate(row):
                    if i < len(normalized_headers):
                        row_dict[normalized_headers[i]] = value
                rows.append(row_dict)
        
        return self._process_rows(rows)
    
    def _normalize_column_name(self, name: str) -> str:
        """تحويل اسم العمود للاسم العربي الموحد"""
        if not name:
            return ''
        
        name_lower = str(name).lower().strip()
        
        # البحث في القاموس
        for eng, ar in self.COLUMN_MAPPING.items():
            if eng in name_lower:
                return ar
        
        return str(name).strip()
    
    def _normalize_columns(self, row: Dict) -> Dict:
        """تحويل أسماء أعمدة الصف"""
        normalized = {}
        for key, value in row.items():
            normalized_key = self._normalize_column_name(key)
            normalized[normalized_key] = value
        return normalized
    
    @transaction.atomic
    def _process_rows(self, rows: List[Dict]) -> Dict[str, Any]:
        """معالجة صفوف البيانات وإنشاء المنتجات"""
        products_created = []
        
        for idx, row in enumerate(rows, start=2):  # بدءاً من السطر 2
            try:
                product = self._create_product_from_row(row, idx)
                if product:
                    products_created.append({
                        'id': str(product.id),
                        'name': product.name,
                        'price': float(product.price),
                    })
                    self.imported_count += 1
            except Exception as e:
                self.errors.append(f'سطر {idx}: {str(e)}')
                self.skipped_count += 1
        
        return {
            'success': True,
            'imported_count': self.imported_count,
            'skipped_count': self.skipped_count,
            'products': products_created,
            'errors': self.errors,
            'warnings': self.warnings,
        }
    
    def _create_product_from_row(self, row: Dict, row_num: int) -> Optional[Product]:
        """إنشاء منتج من صف بيانات"""
        # التحقق من الحقول المطلوبة
        name = row.get('الاسم', '').strip() if row.get('الاسم') else ''
        price_str = row.get('السعر', '')
        
        if not name:
            raise ValueError('الاسم مطلوب')
        
        if not price_str:
            raise ValueError('السعر مطلوب')
        
        # تحويل السعر
        try:
            price = Decimal(str(price_str).replace(',', '').strip())
        except:
            raise ValueError(f'السعر غير صالح: {price_str}')
        
        # البحث عن الفئة
        category = None
        category_name = row.get('الفئة', '').strip() if row.get('الفئة') else ''
        if category_name:
            category = Category.objects.filter(name__icontains=category_name).first()
            if not category:
                self.warnings.append(f'سطر {row_num}: الفئة "{category_name}" غير موجودة')
        
        # الكمية
        stock_quantity = 0
        if row.get('الكمية'):
            try:
                stock_quantity = int(float(str(row['الكمية']).replace(',', '')))
            except:
                self.warnings.append(f'سطر {row_num}: الكمية غير صالحة')
        
        # إنشاء المنتج
        product = Product.objects.create(
            vendor=self.vendor,
            category=category,
            name=name,
            description=row.get('الوصف', '') or '',
            price=price,
            unit=row.get('الوحدة', 'قطعة') or 'قطعة',
            stock_quantity=stock_quantity,
            track_inventory=True,
            status=ProductStatus.DRAFT,
            product_type=ProductType.SIMPLE,
            pricing_type=PricingType.FIXED,
        )
        
        # إضافة المواصفات إن وجدت
        specs = row.get('المواصفات', '')
        if specs:
            try:
                if isinstance(specs, str):
                    specs_dict = json.loads(specs)
                else:
                    specs_dict = specs
                
                for key, value in specs_dict.items():
                    ProductSpecification.objects.create(
                        product=product,
                        name=key,
                        value=str(value),
                    )
            except:
                self.warnings.append(f'سطر {row_num}: تعذر قراءة المواصفات')
        
        return product
    
    @staticmethod
    def get_template() -> bytes:
        """إنشاء قالب Excel للتحميل"""
        try:
            import openpyxl
            from openpyxl.styles import Font, PatternFill, Alignment
        except ImportError:
            # إرجاع CSV بسيط
            return "الاسم,السعر,الوصف,الفئة,الكمية,الوحدة,المواصفات\n".encode('utf-8-sig')
        
        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "المنتجات"
        
        # العناوين
        headers = ['الاسم', 'السعر', 'الوصف', 'الفئة', 'الكمية', 'الوحدة', 'المواصفات']
        
        # تنسيق العناوين
        header_fill = PatternFill(start_color="4472C4", end_color="4472C4", fill_type="solid")
        header_font = Font(color="FFFFFF", bold=True)
        
        for col, header in enumerate(headers, start=1):
            cell = ws.cell(row=1, column=col, value=header)
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = Alignment(horizontal='center')
        
        # أمثلة
        examples = [
            ['حديد تسليح 12مم', 3500, 'حديد تسليح عالي الجودة', 'حديد ومعادن', 100, 'طن', '{"القطر": "12مم", "الطول": "12م"}'],
            ['أسمنت بورتلاندي', 25, 'أسمنت عالي الجودة', 'أسمنت ومواد بناء', 500, 'كيس', '{"الوزن": "50كجم", "النوع": "بورتلاندي"}'],
        ]
        
        for row_idx, example in enumerate(examples, start=2):
            for col_idx, value in enumerate(example, start=1):
                ws.cell(row=row_idx, column=col_idx, value=value)
        
        # ضبط عرض الأعمدة
        ws.column_dimensions['A'].width = 25
        ws.column_dimensions['B'].width = 12
        ws.column_dimensions['C'].width = 35
        ws.column_dimensions['D'].width = 20
        ws.column_dimensions['E'].width = 12
        ws.column_dimensions['F'].width = 12
        ws.column_dimensions['G'].width = 40
        
        # حفظ في buffer
        buffer = io.BytesIO()
        wb.save(buffer)
        buffer.seek(0)
        return buffer.getvalue()


# =============================================
# خدمة المسح الذكي بالذكاء الاصطناعي
# =============================================

class AIProductScanService:
    """
    مسح المنتجات بالذكاء الاصطناعي
    
    يستخرج من الصورة:
    - اسم المنتج
    - المواصفات
    - الفئة المقترحة
    - وصف احترافي
    """
    
    def __init__(self):
        self.api_key = getattr(settings, 'OPENAI_API_KEY', None)
        self.use_mock = not self.api_key or getattr(settings, 'AI_USE_MOCK', False)
    
    async def scan_product_image(
        self,
        image: UploadedFile,
        category_hint: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        مسح صورة منتج واستخراج البيانات
        """
        if self.use_mock:
            return self._mock_scan_result(category_hint)
        
        try:
            return await self._scan_with_openai(image, category_hint)
        except Exception as e:
            logger.error(f"AI scan error: {e}")
            return {
                'success': False,
                'error': f'خطأ في المسح الذكي: {str(e)}',
            }
    
    def scan_product_image_sync(
        self,
        image: UploadedFile,
        category_hint: Optional[str] = None
    ) -> Dict[str, Any]:
        """نسخة متزامنة من المسح"""
        if self.use_mock:
            return self._mock_scan_result(category_hint)
        
        try:
            return self._scan_with_openai_sync(image, category_hint)
        except Exception as e:
            logger.error(f"AI scan error: {e}")
            return {
                'success': False,
                'error': f'خطأ في المسح الذكي: {str(e)}',
            }
    
    def _scan_with_openai_sync(
        self,
        image: UploadedFile,
        category_hint: Optional[str] = None
    ) -> Dict[str, Any]:
        """مسح باستخدام OpenAI Vision API"""
        import requests
        
        # تحويل الصورة إلى base64
        image_content = image.read()
        image.seek(0)  # إعادة المؤشر
        base64_image = base64.b64encode(image_content).decode('utf-8')
        
        # تحديد نوع الصورة
        content_type = image.content_type or 'image/jpeg'
        
        # بناء الطلب
        prompt = self._build_scan_prompt(category_hint)
        
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {self.api_key}"
        }
        
        payload = {
            "model": "gpt-4o",
            "messages": [
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "text",
                            "text": prompt
                        },
                        {
                            "type": "image_url",
                            "image_url": {
                                "url": f"data:{content_type};base64,{base64_image}"
                            }
                        }
                    ]
                }
            ],
            "max_tokens": 1000,
            "response_format": {"type": "json_object"}
        }
        
        response = requests.post(
            "https://api.openai.com/v1/chat/completions",
            headers=headers,
            json=payload,
            timeout=30
        )
        
        if response.status_code != 200:
            raise Exception(f"OpenAI API error: {response.text}")
        
        result = response.json()
        content = result['choices'][0]['message']['content']
        
        try:
            data = json.loads(content)
            return {
                'success': True,
                'data': {
                    'name': data.get('name', ''),
                    'name_en': data.get('name_en', ''),
                    'description': data.get('description', ''),
                    'category': data.get('category', ''),
                    'specifications': data.get('specifications', {}),
                    'suggested_price_range': data.get('price_range', {}),
                    'unit': data.get('unit', 'قطعة'),
                    'keywords': data.get('keywords', []),
                    'quality_notes': data.get('quality_notes', ''),
                }
            }
        except json.JSONDecodeError:
            return {
                'success': True,
                'data': {
                    'name': content[:100],
                    'description': content,
                    'specifications': {},
                }
            }
    
    def _build_scan_prompt(self, category_hint: Optional[str] = None) -> str:
        """بناء prompt للمسح"""
        base_prompt = """أنت خبير في مواد البناء والمنتجات الصناعية في المملكة العربية السعودية.

قم بتحليل هذه الصورة واستخراج المعلومات التالية بصيغة JSON:

{
    "name": "اسم المنتج بالعربية (مختصر ودقيق)",
    "name_en": "اسم المنتج بالإنجليزية",
    "description": "وصف احترافي للمنتج (2-3 جمل)",
    "category": "الفئة المناسبة من: حديد ومعادن، أسمنت ومواد بناء، أدوات صحية، كهربائيات، دهانات، أخرى",
    "specifications": {
        "المادة": "نوع المادة",
        "الحجم": "الأبعاد أو الحجم",
        "اللون": "اللون إن وجد",
        "الوزن": "الوزن إن وجد"
    },
    "price_range": {
        "min": 0,
        "max": 0,
        "currency": "SAR"
    },
    "unit": "وحدة القياس (قطعة، متر، كيلو، طن، إلخ)",
    "keywords": ["كلمات مفتاحية للبحث"],
    "quality_notes": "ملاحظات عن الجودة إن وجدت علامات أو شهادات"
}

أجب بصيغة JSON فقط."""

        if category_hint:
            base_prompt += f"\n\nتلميح: المنتج من فئة {category_hint}"
        
        return base_prompt
    
    def _mock_scan_result(self, category_hint: Optional[str] = None) -> Dict[str, Any]:
        """نتيجة وهمية للاختبار"""
        return {
            'success': True,
            'data': {
                'name': 'منتج تجريبي',
                'name_en': 'Sample Product',
                'description': 'هذا منتج تجريبي تم مسحه بالذكاء الاصطناعي. يرجى تعديل البيانات.',
                'category': category_hint or 'أخرى',
                'specifications': {
                    'المادة': 'غير محدد',
                    'الحجم': 'قياسي',
                },
                'suggested_price_range': {
                    'min': 100,
                    'max': 500,
                    'currency': 'SAR',
                },
                'unit': 'قطعة',
                'keywords': ['منتج', 'مواد بناء'],
                'quality_notes': 'يرجى التحقق من المواصفات',
            },
            'is_mock': True,
        }


# =============================================
# خدمة نسخ المنتجات
# =============================================

class ProductCloneService:
    """نسخ منتج موجود مع تعديلات"""
    
    def __init__(self, vendor):
        self.vendor = vendor
    
    @transaction.atomic
    def clone_product(
        self,
        source_product_id: UUID,
        overrides: Optional[Dict[str, Any]] = None
    ) -> Product:
        """
        نسخ منتج موجود
        
        Args:
            source_product_id: معرف المنتج الأصلي
            overrides: تعديلات على البيانات المنسوخة
        """
        source = Product.objects.get(id=source_product_id)
        overrides = overrides or {}
        
        # إنشاء المنتج الجديد
        new_product = Product.objects.create(
            vendor=self.vendor,
            category=source.category,
            product_type=source.product_type,
            name=overrides.get('name', f"نسخة من {source.name}"),
            name_en=overrides.get('name_en', source.name_en),
            short_description=source.short_description,
            description=source.description,
            pricing_type=source.pricing_type,
            price=Decimal(str(overrides.get('price', source.price))),
            compare_at_price=source.compare_at_price,
            unit=overrides.get('unit', source.unit),
            min_quantity=source.min_quantity,
            max_quantity=source.max_quantity,
            track_inventory=True,
            stock_quantity=int(overrides.get('stock_quantity', 0)),
            lead_time_hours=source.lead_time_hours,
            delivery_option=source.delivery_option,
            free_delivery=source.free_delivery,
            status=ProductStatus.DRAFT,
        )
        
        # نسخ المواصفات
        for spec in source.specifications.all():
            ProductSpecification.objects.create(
                product=new_product,
                name=spec.name,
                value=spec.value,
                sort_order=spec.sort_order,
            )
        
        return new_product

