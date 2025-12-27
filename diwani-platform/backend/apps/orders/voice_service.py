import google.generativeai as genai
import json
import logging
import os
from typing import Dict, Any, Optional
from django.conf import settings
from ninja import UploadedFile

logger = logging.getLogger(__name__)

class VoiceOrderService:
    """
    خدمة تحويل الطلبات الصوتية إلى طلبات منظمة (Voice-to-Order)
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
        try:
            with open(self.context_path, 'r', encoding='utf-8') as f:
                return json.load(f)
        except Exception:
            return {}

    def process_voice_order(self, audio_file: UploadedFile) -> Dict[str, Any]:
        """
        تحليل التسجيل الصوتي واستخراج الطلب
        """
        if self.use_mock or not self.model:
            return self._get_mock_voice_response()

        try:
            audio_data = audio_file.read()
            audio_file.seek(0)
            
            saudi_context = self._load_saudi_context()
            
            prompt = f"""
            Act as a local Saudi construction shop assistant. Listen to this voice note carefully.
            The user is speaking in a Saudi dialect (Najdi, Hijazi, or Southern).
            
            1. Transcribe the audio precisely.
            2. Extract:
               - Products (Items) requested.
               - Quantities (Numbers and Units).
               - Location mentioned (if any).
               - Delivery time (if any).
            
            3. Use this context to identify brands and terms: {json.dumps(saudi_context['market_terms'], ensure_ascii=False)}
            
            OUTPUT FORMAT: Raw JSON ONLY.
            
            JSON Structure:
            {{
                "transcription": "النص المحول من الصوت",
                "items": [
                    {{"item_name": "Product", "quantity": 10.0, "unit": "kg/ton/bag"}}
                ],
                "location": "Declared location",
                "delivery_time": "Time mentioned",
                "is_urgent": true/false,
                "confidence_score": 0.9
            }}
            """
            
            contents = [
                {"mime_type": audio_file.content_type, "data": audio_data},
                prompt
            ]
            
            response = self.model.generate_content(contents)
            result = self._extract_json(response.text)
            
            return result if result else {{}}
            
        except Exception as e:
            logger.error(f"Error processing voice order: {e}")
            return {{}}

    def _extract_json(self, text: str) -> Optional[Dict]:
        try:
            start = text.find('{{')
            end = text.rfind('}}') + 1
            if start != -1 and end != -1:
                return json.loads(text[start:end])
        except Exception:
            pass
        return None

    def _get_mock_voice_response(self) -> Dict:
        return {{
            "transcription": "أبغى خمسين كيس أسمنت مقاوم وعشر أطنان حديد سابك لحي النرجس بكرة الصبح",
            "items": [
                {{"item_name": "أسمنت مقاوم للكبريتات", "quantity": 50.0, "unit": "كيس"}},
                {{"item_name": "حديد سابك", "quantity": 10.0, "unit": "طن"}}
            ],
            "location": "حي النرجس",
            "delivery_time": "بكرة الصبح",
            "is_urgent": False,
            "confidence_score": 1.0
        }}

voice_order_service = VoiceOrderService()
