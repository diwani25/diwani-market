import google.generativeai as genai
import json
import logging
import base64
from typing import Dict, Any, Optional
from django.conf import settings
from ninja import UploadedFile

logger = logging.getLogger(__name__)

class GeminiProductScanner:
    """
    خدمة المسح الذكي للمنتجات باستخدام Gemini Pro Vision - تدعم تعدد اللغات
    """
    
    def __init__(self):
        self.api_key = getattr(settings, 'GEMINI_API_KEY', None)
        self.use_mock = getattr(settings, 'AI_USE_MOCK', False)
        
        if self.api_key and not self.use_mock:
            genai.configure(api_key=self.api_key)
            self.model = genai.GenerativeModel('gemini-1.5-flash')
        else:
            self.model = None
            if not self.api_key:
                logger.warning("GEMINI_API_KEY is not set. AI Scanner will be disabled.")

    def scan_image(self, image_file: UploadedFile, category_hint: Optional[str] = None, lang: str = 'ar') -> Dict[str, Any]:
        """
        تحليل صورة المنتج واستخراج البيانات باللغتين أو لغة محددة
        """
        if self.use_mock or not self.model:
            return self._get_mock_response(lang)

        try:
            image_data = image_file.read()
            image_file.seek(0)
            
            # بناء برومبت ذكي يطلب البيانات باللغتين لضمان الترجمة الدقيقة
            prompt = self._build_multilingual_prompt(category_hint, lang)
            
            contents = [
                {"mime_type": image_file.content_type, "data": image_data},
                prompt
            ]
            
            response = self.model.generate_content(contents)
            result_json = self._extract_json(response.text)
            
            if not result_json:
                raise ValueError("Could not parse AI response as JSON")

            return {
                'success': True,
                'data': result_json,
                'detected_lang': lang
            }

        except Exception as e:
            logger.error(f"Gemini Scan Error: {e}")
            return {'success': False, 'error': f'AI Error: {str(e)}'}

    def _build_multilingual_prompt(self, category_hint: Optional[str], target_lang: str) -> str:
        return f"""
        Act as a professional construction & industrial supply auditor. Analyze this product image for a premium marketplace.
        Identify the product with extreme technical precision.
        
        LOOK FOR: Certification logos (SASO, ISO, UL, CE), warranty periods, and technical grade/standards.
        
        REQUIRED OUTPUT: Raw JSON format ONLY. 
        Provide fields in BOTH Arabic AND English for names and descriptions.
        
        JSON Structure:
        {{
            "name_ar": "اسم المنتج التقني بالعربي",
            "name_en": "Technical Product Name in English",
            "description_ar": "وصف مهني دقيق يشمل المواد والاستخدام",
            "description_en": "Professional description including materials and usage",
            "category": "Suggested category",
            "is_verified": true,
            "certifications": ["SASO", "ISO 9001"],
            "warranty": "5 Years",
            "quality_standards": "ASTM C150",
            "specifications": {{
                "brand": "Brand",
                "model": "Model",
                "material": "Material",
                "origin": "Country of origin",
                "other": {{}}
            }},
            "suggested_price": {{"min": 0, "max": 0, "currency": "SAR"}}
        }}

        Technical Hint: Use industry terms like 'Ready-mix Grade 40', 'Epoxy Coating', 'Galvanized Steel'.
        Category Hint: {category_hint or 'Construction Materials'}
        """

    def _extract_json(self, text: str) -> Optional[Dict[str, Any]]:
        try:
            # Handle markdown code blocks
            if "```json" in text:
                text = text.split("```json")[1].split("```")[0]
            elif "```" in text:
                text = text.split("```")[1].split("```")[0]
            
            return json.loads(text.strip())
        except:
            # Fallback regex-like search
            try:
                start = text.find('{')
                end = text.rfind('}') + 1
                return json.loads(text[start:end])
            except:
                return None

    def _get_mock_response(self, lang: str) -> Dict[str, Any]:
        """استجابة وهمية للتطوير"""
        return {
            'success': True,
            'is_mock': True,
            'data': {
                'name_ar': 'منتج تجريبي',
                'name_en': 'Mock Product',
                'description_ar': 'هذا وصف تجريبي لأن المفتاح غير مفعل.',
                'description_en': 'This is a mock description because API key is missing.',
                'category': 'General',
                'unit': 'Piece',
                'specifications': {'brand': 'Diwani', 'material': 'Steel'},
                'suggested_price': {'min': 10, 'max': 50, 'currency': 'SAR'}
            }
        }

gemini_scanner = GeminiProductScanner()
