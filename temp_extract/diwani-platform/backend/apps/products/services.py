import redis
import logging
from decimal import Decimal
from django.conf import settings
from django.db import transaction
from apps.products.models import Product

logger = logging.getLogger(__name__)

# إعداد عميل Redis
redis_client = redis.StrictRedis.from_url(settings.REDIS_URL, decode_responses=True)

class InventoryService:
    """
    خدمة إدارة المخزون والحجز المؤقت
    """
    
    @staticmethod
    def reserve_stock(product_id: str, quantity: Decimal, timeout: int = 300) -> bool:
        """
        حجز كمية من المنتج مؤقتاً في Redis
        
        :param product_id: ID المنتج
        :param quantity: الكمية المطلوبة
        :param timeout: مدة الحجز بالثواني (الافتراضي 5 دقائق)
        :return: True إذا نجح الحجز
        """
        lock_key = f"inventory_lock:{product_id}"
        reserved_key = f"reserved_stock:{product_id}"
        
        try:
            # استخدام lock لمنع الـ Race Conditions
            with redis_client.lock(lock_key, timeout=10, blocking_timeout=5):
                product = Product.objects.get(id=product_id)
                
                # الكمية المحجوزة حالياً في Redis
                already_reserved = Decimal(redis_client.get(reserved_key) or 0)
                
                # التحقق من أن المخزون المتاح (الحقيقي - المحجوز) كافٍ
                available_stock = product.stock_quantity - already_reserved
                
                if available_stock >= quantity:
                    # زيادة الحجز في Redis
                    new_reserved = already_reserved + quantity
                    redis_client.setex(reserved_key, timeout, str(new_reserved))
                    logger.info(f"Successfully reserved {quantity} of product {product_id}. Total reserved: {new_reserved}")
                    return True
                else:
                    logger.warning(f"Insufficient stock for product {product_id}. Available: {available_stock}, Requested: {quantity}")
                    return False
                    
        except Product.DoesNotExist:
            logger.error(f"Product {product_id} not found for reservation")
            return False
        except Exception as e:
            logger.error(f"Error reserving stock for product {product_id}: {e}")
            return False

    @staticmethod
    def commit_stock(product_id: str, quantity: Decimal):
        """
        تثبيت الخصم في قاعدة البيانات بعد نجاح الدفع
        """
        try:
            with transaction.atomic():
                product = Product.objects.select_for_update().get(id=product_id)
                product.stock_quantity -= quantity
                product.save()
                
                # تقليل الحجز في Redis (لأن الخصم أصبح حقيقياً)
                reserved_key = f"reserved_stock:{product_id}"
                already_reserved = Decimal(redis_client.get(reserved_key) or 0)
                new_reserved = max(0, already_reserved - quantity)
                
                if new_reserved > 0:
                    redis_client.set(reserved_key, str(new_reserved))
                else:
                    redis_client.delete(reserved_key)
                    
                logger.info(f"Committed {quantity} from stock for product {product_id}")
        except Exception as e:
            logger.error(f"Error committing stock for product {product_id}: {e}")

    @staticmethod
    def release_stock(product_id: str, quantity: Decimal):
        """
        إلغاء الحجز (في حالة فشل الدفع أو انتهاء المدة)
        """
        reserved_key = f"reserved_stock:{product_id}"
        try:
            already_reserved = Decimal(redis_client.get(reserved_key) or 0)
            new_reserved = max(0, already_reserved - quantity)
            
            if new_reserved > 0:
                redis_client.set(reserved_key, str(new_reserved))
            else:
                redis_client.delete(reserved_key)
            logger.info(f"Released {quantity} from reserved stock for product {product_id}")
        except Exception as e:
            logger.error(f"Error releasing stock for product {product_id}: {e}")

inventory_service = InventoryService()
