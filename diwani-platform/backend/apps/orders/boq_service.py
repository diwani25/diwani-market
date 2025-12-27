import google.generativeai as genai
import json
import os
import logging
from typing import Dict, Any, List, Optional
from django.conf import settings
from ninja import UploadedFile

logger = logging.getLogger(__name__)

class BOQParserService:
    """
    خدمة تحليل جداول الكميات والمخططات الهندسية (BOQ Parser)
    """

    def __init__(self):
        self.api_key = getattr(settings, 'GEMINI_API_KEY', None)
        self.use_mock = getattr(settings, 'AI_USE_MOCK', False)
        self.context_path = os.path.join(
            settings.BASE_DIR, 'apps', 'products', 'saudi_context.json'
        )
        
        if self.api_key and not self.use_mock:
            genai.configure(api_key=self.api_key)
            self.model = genai.GenerativeModel('gemini-1.5-flash')
        else:
            self.model = None

    def _load_saudi_context(self) -> Dict:
        """تحميل سياق السوق السعودي لضبط المصطلحات"""
        try:
            with open(self.context_path, 'r', encoding='utf-8') as f:
                return json.load(f)
        except Exception as e:
            logger.error(f"Error loading saudi_context.json: {e}")
            return {}

    def parse_boq_file(self, boq_file: UploadedFile) -> List[Dict[str, Any]]:
        """
        تحليل ملف جدول الكميات واستخراج البيانات بصورة منظمة
        """
        if self.use_mock or not self.model:
            return self._get_mock_boq_data()

        try:
            file_data = boq_file.read()
            boq_file.seek(0)
            
            saudi_context = self._load_saudi_context()
            
            prompt = f"""
            Act as a Senior Quantity Surveyor in Saudi Arabia. 
            Analyze this Bill of Quantities (BOQ) or Engineering Drawing.
            
            1. Extract all items, quantities, and units.
            2. Match items with these Saudi Market Terms and Standards: {json.dumps(saudi_context['market_terms'], ensure_ascii=False)}
            3. Ensure all names are in technical ARABIC used in the Saudi construction site.
            
            OUTPUT FORMAT: Raw JSON array ONLY.
            
            JSON Structure:
            [
              {{
                "item_name": "اسم الصنف التقني",
                "quantity": 100.0,
                "unit": "متر / كيس / طن",
                "specification": "المواصفات الفنية المستخرجة",
                "suggested_brand": "Brand if mentioned",
                "confidence_score": 0.95
              }}
            ]
            
            Important: If an item is ambiguous, flag it in the specification.
            """
            
            contents = [
                {"mime_type": boq_file.content_type, "data": file_data},
                prompt
            ]
            
            response = self.model.generate_content(contents)
            items = self._extract_json(response.text)
            
            return items if items else []
            
        except Exception as e:
            logger.error(f"Error parsing BOQ file: {e}")
            return []

    def _extract_json(self, text: str) -> Optional[List]:
        """استخراج المصفوفة من نص الرد"""
        try:
            start = text.find('[')
            end = text.rfind(']') + 1
            if start != -1 and end != -1:
                return json.loads(text[start:end])
        except Exception as e:
            logger.error(f"JSON extraction error: {e}")
        return None

    def _get_mock_boq_data(self) -> List[Dict]:
        """بيانات وهمية للتطوير"""
        return [
            {
                "item_name": "أسمنت بورتلاندي عادي (اليمامة)",
                "quantity": 500.0,
                "unit": "كيس",
                "specification": "مطابق للمواصفات السعودية ASTM C150",
                "suggested_brand": "Yamama",
                "confidence_score": 1.0
            },
            {
                "item_name": "حديد تسليح سابك 14 ملم",
                "quantity": 12.0,
                "unit": "طن",
                "specification": "Grade 60, Standard length 12m",
                "suggested_brand": "Sabic",
                "confidence_score": 1.0
            }
        ]

boq_parser = BOQParserService()
