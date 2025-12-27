import logging
from typing import List, Dict, Any
from .matcher_service import vendor_matcher_service

logger = logging.getLogger(__name__)

class ChatRouterService:
    """
    خدمة توجيه الطلبات والمطابقة النهائية (The Intelligent Chat Router)
    بصفتها دلال السوق الذكي
    """

    def route_and_aggregate(self, parsed_items: List[Dict[str, Any]], location_query: str = None) -> Dict[str, Any]:
        """
        أخذ قائمة الأصناف المحللة والعثور على أفضل الموردين لها
        """
        final_proposal = {
            "summary": "لقد وجدت لك أفضل العروض المتاحة في السوق حالياً",
            "items_with_offers": [],
            "total_estimated_price": 0.0
        }

        for item in parsed_items:
            item_name = item.get('item_name')
            quantity = item.get('quantity', 1)
            
            # البحث عن موردين لهذا الصنف
            offers = vendor_matcher_service.find_best_offers(item_name, location_query)
            best_offer = vendor_matcher_service.get_jokers_pick(offers)
            
            item_entry = {
                "requested_item": item_name,
                "requested_quantity": quantity,
                "best_offer": best_offer,
                "alternative_offers": offers[1:3] if len(offers) > 1 else [],
                "found": True if best_offer else False
            }
            
            if best_offer:
                final_proposal["total_estimated_price"] += best_offer['price'] * float(quantity)
            
            final_proposal["items_with_offers"].append(item_entry)

        return final_proposal

chat_router_service = ChatRouterService()
