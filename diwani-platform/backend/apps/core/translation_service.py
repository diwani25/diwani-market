"""
Translation Service - Automatic Arabic ↔ English Translation
==============================================================

Provides automatic translation for all vendor content.
Uses Google Translate API via deep-translator library.
"""

from deep_translator import GoogleTranslator
from typing import Optional, List
import logging

logger = logging.getLogger(__name__)


class TranslationService:
    """Automatic translation service for Arabic ↔ English"""
    
    @staticmethod
    def translate_ar_to_en(text: str) -> str:
        """
        Translate Arabic text to English
        
        Args:
            text: Arabic text to translate
            
        Returns:
            Translated English text, or empty string if translation fails
        """
        if not text or not text.strip():
            return ""
        
        try:
            translator = GoogleTranslator(source='ar', target='en')
            translated = translator.translate(text)
            logger.info(f"Translation: {text[:50]}... → {translated[:50]}...")
            return translated
        except Exception as e:
            logger.error(f"Translation failed for '{text[:50]}...': {e}")
            return ""  # Fail gracefully - don't break the system
    
    @staticmethod
    def translate_en_to_ar(text: str) -> str:
        """
        Translate English text to Arabic
        
        Args:
            text: English text to translate
            
        Returns:
            Translated Arabic text, or empty string if translation fails
        """
        if not text or not text.strip():
            return ""
        
        try:
            translator = GoogleTranslator(source='en', target='ar')
            translated = translator.translate(text)
            logger.info(f"Translation: {text[:50]}... → {translated[:50]}...")
            return translated
        except Exception as e:
            logger.error(f"Translation failed for '{text[:50]}...': {e}")
            return ""
    
    @staticmethod
    def auto_fill_english_fields(
        obj, 
        fields: List[str] = ['name', 'description', 'short_description']
    ) -> bool:
        """
        Auto-fill English fields if they are empty
        
        Args:
            obj: Django model instance
            fields: List of field names to translate (without _en suffix)
            
        Returns:
            True if any field was translated, False otherwise
        """
        translated_any = False
        
        for field in fields:
            ar_field = field
            en_field = f"{field}_en"
            
            # Check if both fields exist on the object
            if not hasattr(obj, en_field) or not hasattr(obj, ar_field):
                continue
            
            ar_value = getattr(obj, ar_field)
            en_value = getattr(obj, en_field)
            
            # Only translate if English is empty and Arabic exists
            if ar_value and not en_value:
                translated = TranslationService.translate_ar_to_en(ar_value)
                if translated:
                    setattr(obj, en_field, translated)
                    translated_any = True
                    logger.info(
                        f"Auto-translated {obj.__class__.__name__}.{ar_field}: "
                        f"{ar_value[:30]}... → {translated[:30]}..."
                    )
        
        return translated_any


# Global instance
translation_service = TranslationService()
