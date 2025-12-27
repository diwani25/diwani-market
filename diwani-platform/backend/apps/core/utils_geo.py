import math
import logging
import googlemaps
from typing import Tuple, Dict, Any, Optional
from decimal import Decimal
from django.conf import settings

logger = logging.getLogger(__name__)

def calculate_haversine_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """
    حساب المسافة بصيغة Haversine بين نقطتين (بالكيلومتر) - النسخة المحلية
    """
    R = 6371.0  # نصف قطر الأرض بالكيلومتر
    
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    
    a = math.sin(dphi / 2)**2 + \
        math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2)**2
    
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    distance = R * c
    
    return round(distance, 2)

def get_real_route_info(lat1: float, lon1: float, lat2: float, lon2: float) -> Dict[str, Any]:
    """
    الحصول على معلومات المسافة والوقت الحقيقية عبر Google Maps
    مع نظام Fallback للـ Haversine في حالة الفشل
    """
    api_key = getattr(settings, 'GOOGLE_MAPS_API_KEY', None)
    
    if api_key:
        try:
            gmaps = googlemaps.Client(key=api_key)
            result = gmaps.distance_matrix(
                origins=[(lat1, lon1)],
                destinations=[(lat2, lon2)],
                mode="driving",
                language="ar"
            )
            
            if result['status'] == 'OK':
                element = result['rows'][0]['elements'][0]
                if element['status'] == 'OK':
                    return {
                        'success': True,
                        'source': 'google_maps',
                        'distance_km': round(element['distance']['value'] / 1000, 2),
                        'duration_mins': round(element['duration']['value'] / 60, 1),
                        'distance_text': element['distance']['text'],
                        'duration_text': element['duration']['text']
                    }
        except Exception as e:
            logger.error(f"Google Maps distance calculation failed: {e}")

    # Fallback to Haversine if Google fails or key is missing
    h_dist = calculate_haversine_distance(lat1, lon1, lat2, lon2)
    return {
        'success': True,
        'source': 'haversine_local',
        'distance_km': h_dist,
        'duration_mins': round(h_dist * 2, 1), # تقدير تقريبي: 2 دقيقة لكل كم
        'distance_text': f"{h_dist} km",
        'duration_text': f"{round(h_dist * 2, 1)} min"
    }

def is_within_geofence(current_lat: float, current_lng: float, target_lat: float, target_lng: float, radius_meters: float = 100) -> bool:
    """
    التحقق مما إذا كان الموقع الحالي ضمن سياج جغرافي معين
    """
    distance_km = calculate_haversine_distance(current_lat, current_lng, target_lat, target_lng)
    return (distance_km * 1000) <= radius_meters

def simulate_arrival_check(delivery_id: str, current_lat: float, current_lng: float, target_lat: float, target_lng: float) -> Dict[str, Any]:
    """
    محاكاة وصول السائق للتحقق من التكلفة والجيوفينسينج
    باستخدام بيانات الطرق الحقيقية
    """
    route_info = get_real_route_info(current_lat, current_lng, target_lat, target_lng)
    is_arrived = is_within_geofence(current_lat, current_lng, target_lat, target_lng, radius_meters=200)
    
    return {
        'delivery_id': delivery_id,
        'is_arrived': is_arrived,
        'distance_remaining_km': route_info['distance_km'],
        'estimated_duration_mins': route_info['duration_mins'],
        'status': 'Arrived' if is_arrived else 'In Transit',
        'provider': route_info['source']
    }
