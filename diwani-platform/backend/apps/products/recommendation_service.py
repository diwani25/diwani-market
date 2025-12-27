import logging
from typing import List, Dict, Any
from .models import Product, ProductStatus
from django.db.models import Q

logger = logging.getLogger(__name__)

class RecommendationService:
    """
    خدمة التوصيات المبنية على التوافق التقني والذكاء الاصطناعي
    """

    def get_technical_recommendations(self, product_id: str) -> List[Product]:
        """
        الحصول على منتجات مكملة فنياً (Technical Match)
        """
        try:
            main_product = Product.objects.get(id=product_id)
            
            # منطق بسيط للتوصيات التقنية بناءً على الكلمات المفتاحية والأقسام
            # يمكن توسيعه لاحقاً باستخدام Gemini لربط المنتجات ديناميكياً
            
            recommendations = []
            
            if "سيراميك" in main_product.name or "بلاط" in main_product.name:
                # اقتراح غراء بلاط وترويبة
                recommendations = Product.objects.filter(
                    Q(name__icontains="غراء") | Q(name__icontains="ترويبة"),
                    status=ProductStatus.ACTIVE
                ).exclude(id=product_id)[:4]
                
            elif "حديد" in main_product.name:
                # اقتراح سلك تربيط
                recommendations = Product.objects.filter(
                    name__icontains="سلك تربيط",
                    status=ProductStatus.ACTIVE
                ).exclude(id=product_id)[:4]
                
            elif "دهان" in main_product.name or "بوية" in main_product.name:
                # اقتراح فرش و رولات و معجون
                recommendations = Product.objects.filter(
                    Q(name__icontains="فرشة") | Q(name__icontains="رول") | Q(name__icontains="معجون"),
                    status=ProductStatus.ACTIVE
                ).exclude(id=product_id)[:4]

            return list(recommendations)

        except Product.DoesNotExist:
            return []
        except Exception as e:
            logger.error(f"Error getting recommendations: {e}")
            return []

recommendation_service = RecommendationService()
