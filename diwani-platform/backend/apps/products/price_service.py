import logging
from decimal import Decimal
from django.db.models import Avg, Max, Min
from django.utils import timezone
from .models import Product, ProductStatus
from typing import Dict, Any, Optional

logger = logging.getLogger(__name__)

class PriceTrendService:
    """
    خدمة تتبع اتجاهات الأسعار وتقديم النصائح الذكية (Price Pulse Index)
    """

    def get_market_sentiment(self, search_query: str) -> Dict[str, Any]:
        """
        تحليل وضع السوق لمنتج معين بناءً على البيانات الحالية
        """
        # البحث عن المنتجات النشطة المطابقة
        products = Product.objects.filter(
            name__icontains=search_query,
            status=ProductStatus.ACTIVE
        )
        
        if not products.exists():
            return {
                "message": f"عذراً، لا توجد بيانات كافية حالياً عن {search_query}",
                "trend": "unknown"
            }

        stats = products.aggregate(
            avg_price=Avg('price'),
            min_price=Min('price'),
            max_price=Max('price')
        )

        avg_price = stats['avg_price']
        min_price = stats['min_price']
        
        # منطق وهمي للاتجاه (يمكن ربطه ببيانات تاريخية لاحقاً)
        # هنا سنفترض أننا نقارن بمتوسط ثابت أو عشوائي بسيط للمحاكاة
        trend = "stable"
        if avg_price > 3000: # مثال للحديد
            trend = "up"
        elif avg_price < 20.0: # مثال للأسمنت
            trend = "down"

        return {
            "item_name": search_query,
            "average_price": round(float(avg_price), 2),
            "min_price": round(float(min_price), 2),
            "max_price": round(float(stats['max_price']), 2),
            "currency": "SAR",
            "trend": trend,
            "advice": self._generate_advice(trend, search_query),
            "smart_nudge": self._generate_nudge(min_price, search_query)
        }

    def _generate_advice(self, trend: str, item_name: str) -> str:
        if trend == "up":
            return f"السوق حالياً في ارتفاع لـ {item_name}، ننصح بالشراء الآن قبل زيادة الأسعار."
        elif trend == "down":
            return f"نلاحظ انخفاضاً طفيفاً في أسعار {item_name}، فرصة ممتازة للمقاولين لتقليل التكاليف."
        return f"أسعار {item_name} مستقرة حالياً في السوق السعودي."

    def _generate_nudge(self, min_price: Decimal, item_name: str) -> str:
        return f"مهتم بـ {item_name}؟ لدينا الآن عرض خاص بسعر {round(min_price, 2)} ريال للكميات الكبيرة. هل تود الحصول على عرض سعر؟"

price_trend_service = PriceTrendService()
