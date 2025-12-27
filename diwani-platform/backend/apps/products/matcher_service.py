import logging
from typing import List, Dict, Any
from django.db.models import Q
from decimal import Decimal
from .models import Product, ProductStatus
from .models_master_catalog import MasterProduct, MasterProductLink
from apps.stores.models import Store

logger = logging.getLogger(__name__)

class VendorMatcherService:
    """
    خدمة مطابقة الموردين والعثور على أفضل العروض (Vendor Matching & Routing)
    """

    def find_best_offers(self, item_name: str, location_query: str = None) -> List[Dict[str, Any]]:
        """
        البحث عن أفضل العروض للمنتج من الموردين المسجلين
        """
        # البحث عن المنتجات المطابقة والنشطة
        products = Product.objects.filter(
            Q(name__icontains=item_name) | Q(short_description__icontains=item_name),
            status=ProductStatus.ACTIVE
        ).select_related('vendor')

        offers = []
        for product in products:
            vendor = product.vendor
            
            # محاولة الحصول على الصورة من الكتالوج الموحد (Standard Image)
            image_url = None
            if hasattr(product, 'master_link'):
                master_product = product.master_link.master_product
                if master_product.image:
                    image_url = master_product.image.url
            
            if not image_url and product.images.exists():
                image_url = product.images.first().image.url

            # حساب قوة العرض (Score)
            score = float(vendor.rating or 0) * 10
            
            offer = {
                "product_id": str(product.id),
                "product_name": product.name,
                "price": float(product.price),
                "image_url": image_url,
                "vendor_name": vendor.name,
                "vendor_id": str(vendor.id),
                "vendor_rating": float(vendor.rating or 0),
                "is_verified": vendor.is_verified,
                "delivery_time": f"{product.lead_time_hours or 24} ساعة",
                "score": score
            }
            offers.append(offer)

        # ترتيب العروض حسب السعر الأقل والتقييم الأعلى
        sorted_offers = sorted(offers, key=lambda x: (x['price'], -x['score']))
        
        return sorted_offers[:5] # إعادة أفضل 5 عروض

    def get_jokers_pick(self, offers: List[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
        """
        توصية "الجوكر" بناءً على أفضل توازن بين السعر والكفاءة
        """
        if not offers:
            return None
        return offers[0] # حالياً نختار الأول (الأرخص والأعلى تقييماً)

vendor_matcher_service = VendorMatcherService()
