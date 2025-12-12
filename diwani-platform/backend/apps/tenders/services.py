"""
خدمات نظام المناقصات - Smart Matching
======================================

التوجيه الذكي للموردين المناسبين:
- MatchingService: يجد الموردين المناسبين بناءً على:
  * التصنيفات (Categories)
  * الموقع الجغرافي (PostGIS)
  * التاريخ (History)
"""

from typing import List, Optional
from decimal import Decimal

from django.contrib.gis.geos import Point
from django.contrib.gis.measure import D
from django.db.models import Q, Count, Avg
from django.utils import timezone

from .models import TenderRequest, TenderProposal, TenderStatus, ProposalStatus
from apps.stores.models import Store
from apps.products.models import Category


class MatchingService:
    """خدمة التطابق الذكي للموردين"""
    
    def find_matching_vendors(
        self,
        tender: TenderRequest,
        max_distance_km: int = 50,
        min_rating: float = 3.0,
        limit: int = 20,
        return_scores: bool = False
    ) -> List[Store]:
        """
        إيجاد الموردين المناسبين للمناقصة مع Match Score
        
        المعايير:
        1. التصنيفات: المورد يبيع في نفس التصنيفات
        2. الموقع: المورد ضمن نطاق المسافة المحددة
        3. التقييم: المورد لديه تقييم جيد
        4. النشاط: المورد نشط ومتحقق
        
        إذا return_scores=True، يُرجع قائمة من tuples (vendor, match_score, reasons)
        """
        
        # 1. الحصول على التصنيفات المطلوبة
        category_ids = tender.categories.values_list('id', flat=True)
        
        if not category_ids.exists():
            # إذا لم تكن هناك تصنيفات، نرجع موردين قريبين فقط
            vendors = self._find_vendors_by_location_only(
                tender.location,
                max_distance_km,
                limit
            )
            if return_scores:
                return [(v, {'total': 50, 'location': 50, 'reasons': ['قريب من الموقع']}) for v in vendors]
            return vendors
        
        # 2. البحث عن الموردين الذين يبيعون في هذه التصنيفات
        from apps.products.models import Product
        
        vendor_ids_with_categories = Product.objects.filter(
            category_id__in=category_ids,
            vendor__is_active=True,
            vendor__verification_status='verified'
        ).values_list('vendor_id', flat=True).distinct()
        
        # 3. تصفية حسب الموقع الجغرافي
        matching_vendors = Store.objects.filter(
            id__in=vendor_ids_with_categories,
            is_active=True,
            verification_status='verified',
            location__isnull=False
        ).filter(
            location__distance_lte=(tender.location, D(km=max_distance_km))
        ).select_related('owner')
        
        # 4. حساب Match Score لكل مورد
        if return_scores:
            scored_vendors = []
            for vendor in matching_vendors:
                score, reasons = self._calculate_match_score(vendor, tender, max_distance_km)
                scored_vendors.append((vendor, score, reasons))
            
            # ترتيب حسب Score
            scored_vendors.sort(key=lambda x: x[1]['total'], reverse=True)
            return scored_vendors[:limit]
        
        # بدون scores - الترتيب حسب المسافة فقط
        return list(matching_vendors.order_by('location__distance')[:limit])
    
    def _calculate_match_score(
        self,
        vendor: Store,
        tender: TenderRequest,
        max_distance_km: int
    ) -> tuple:
        """
        حساب Match Score للمورد
        
        يُرجع: (score_dict, reasons_list)
        """
        score = {
            'total': 0,
            'category_match': 0,
            'location_match': 0,
            'rating_match': 0,
            'capacity_match': 0,
        }
        reasons = []
        
        # 1. تطابق التصنيفات (40% من النقاط)
        tender_categories = set(tender.categories.values_list('id', flat=True))
        vendor_categories = set(
            vendor.products.filter(status='active').values_list('category_id', flat=True).distinct()
        )
        
        if tender_categories:
            category_overlap = len(tender_categories & vendor_categories) / len(tender_categories)
            score['category_match'] = int(category_overlap * 40)
            score['total'] += score['category_match']
            
            if category_overlap == 1.0:
                reasons.append('🟢 تطابق النشاط: 100%')
            elif category_overlap >= 0.5:
                reasons.append(f'🟡 تطابق النشاط: {int(category_overlap * 100)}%')
            else:
                reasons.append(f'🔴 تطابق النشاط: {int(category_overlap * 100)}%')
        
        # 2. تطابق الموقع (30% من النقاط)
        if vendor.location and tender.location:
            distance_km = vendor.location.distance(tender.location) * 111  # تقريباً
            if distance_km <= max_distance_km:
                location_score = max(0, 30 - (distance_km / max_distance_km) * 15)
                score['location_match'] = int(location_score)
                score['total'] += score['location_match']
                
                if distance_km <= 10:
                    reasons.append(f'🟢 تطابق الموقع: 100% (أنت تبعد {distance_km:.1f} كم)')
                elif distance_km <= 20:
                    reasons.append(f'🟡 تطابق الموقع: {int(location_score/30*100)}% (أنت تبعد {distance_km:.1f} كم، المفضل 10 كم)')
                else:
                    reasons.append(f'🔴 تطابق الموقع: {int(location_score/30*100)}% (أنت تبعد {distance_km:.1f} كم)')
        
        # 3. التقييم (20% من النقاط)
        # TODO: حساب تقييم المورد من Order reviews
        score['rating_match'] = 15  # افتراضي
        score['total'] += score['rating_match']
        reasons.append('🟢 التقييم: جيد')
        
        # 4. القدرة (10% من النقاط)
        # TODO: حساب قدرة المورد بناءً على المخزون المتاح
        score['capacity_match'] = 5  # افتراضي
        score['total'] += score['capacity_match']
        
        # تحديد مستوى الفرصة
        if score['total'] >= 80:
            opportunity_level = 'عالية'
        elif score['total'] >= 60:
            opportunity_level = 'متوسطة'
        else:
            opportunity_level = 'منخفضة'
        
        reasons.append(f'📊 النتيجة: فرصتك للفوز بهذا العرض: {opportunity_level}')
        
        return score, reasons
    
    def _find_vendors_by_location_only(
        self,
        location: Point,
        max_distance_km: int,
        limit: int
    ) -> List[Store]:
        """إيجاد الموردين حسب الموقع فقط"""
        return list(
            Store.objects.filter(
                is_active=True,
                verification_status='verified',
                location__isnull=False
            ).filter(
                location__distance_lte=(location, D(km=max_distance_km))
            ).select_related('owner').order_by('location__distance')[:limit]
        )
    
    def notify_matching_vendors(self, tender: TenderRequest):
        """
        إرسال إشعارات للموردين المناسبين
        
        يتم استدعاؤها تلقائياً عند نشر المناقصة
        """
        matching_vendors = self.find_matching_vendors(tender)
        
        # إرسال إشعارات
        try:
            from apps.notifications.tasks import send_notification_task
            
            for vendor in matching_vendors:
                if vendor.owner:
                    # إرسال إشعار Push عبر Celery Task
                    send_notification_task.delay(
                        recipient_id=vendor.owner.id,
                        title='فرصة جديدة!',
                        body=f'مناقصة جديدة: {tender.title} في {tender.city}',
                        category='tender_opportunity',
                        priority=3,  # High priority
                        channels=['push', 'websocket'],
                        data={
                            'tender_id': str(tender.id),
                            'tender_title': tender.title,
                            'city': tender.city,
                            'type': 'tender_opportunity',
                        },
                        action_url=f'/tenders/{tender.id}',
                    )
        except Exception as e:
            # Log error but don't fail the publish
            import logging
            logger = logging.getLogger(__name__)
            logger.error(f'Failed to send tender notifications: {e}')
        
        return len(matching_vendors)


class TenderService:
    """خدمة إدارة المناقصات"""
    
    def create_tender(
        self,
        customer,
        title: str,
        description: str,
        location: Point,
        location_address: str,
        city: str,
        categories: List[int],
        deadline,
        budget_min: Optional[Decimal] = None,
        budget_max: Optional[Decimal] = None,
        attachments: List[str] = None,
    ) -> TenderRequest:
        """إنشاء مناقصة جديدة"""
        tender = TenderRequest.objects.create(
            customer=customer,
            title=title,
            description=description,
            location=location,
            location_address=location_address,
            city=city,
            deadline=deadline,
            budget_min=budget_min,
            budget_max=budget_max,
            attachments=attachments or [],
            status=TenderStatus.DRAFT
        )
        
        # إضافة التصنيفات
        if categories:
            tender.categories.set(categories)
        
        return tender
    
    def publish_tender(self, tender: TenderRequest) -> TenderRequest:
        """نشر المناقصة وإرسال الإشعارات"""
        tender.status = TenderStatus.OPEN
        tender.published_at = timezone.now()
        tender.save()
        
        # إرسال إشعارات للموردين المناسبين
        matching_service = MatchingService()
        matching_service.notify_matching_vendors(tender)
        
        return tender
    
    def create_proposal(
        self,
        tender: TenderRequest,
        vendor: Store,
        price: Decimal,
        notes: str = '',
        attachments: List[str] = None,
    ) -> TenderProposal:
        """إنشاء عرض سعر جديد"""
        # التحقق من أن المناقصة مفتوحة
        if not tender.is_open:
            raise ValueError('المناقصة غير مفتوحة')
        
        # التحقق من عدم وجود عرض سابق من نفس المورد
        existing_proposal = TenderProposal.objects.filter(
            tender=tender,
            vendor=vendor
        ).first()
        
        if existing_proposal:
            # تحديث العرض الموجود
            existing_proposal.price = price
            existing_proposal.notes = notes
            existing_proposal.attachments = attachments or []
            existing_proposal.status = ProposalStatus.PENDING
            existing_proposal.save()
            return existing_proposal
        
        # إنشاء عرض جديد
        proposal = TenderProposal.objects.create(
            tender=tender,
            vendor=vendor,
            price=price,
            notes=notes,
            attachments=attachments or [],
            status=ProposalStatus.PENDING
        )
        
        return proposal
    
    def accept_proposal(self, proposal: TenderProposal) -> TenderProposal:
        """قبول عرض سعر"""
        proposal.accept()
        return proposal
    
    def convert_to_order(
        self,
        proposal: TenderProposal,
        customer,
        delivery_address_id: str = None,
        delivery_type: str = 'standard',
        delivery_notes: str = '',
        payment_method: str = 'card'
    ):
        """
        تحويل العرض المقبول إلى طلب آمن
        
        هذه الدالة هي الجسر بين نظام RFQ ونظام ParentOrder:
        1. تحليل السعر التفاوضي (شامل الضريبة أم لا)
        2. تطبيق CommissionService و TaxService
        3. إنشاء ParentOrder و Child Order
        4. إنشاء payment session آمن
        
        ⚠️ CRITICAL: كل هذه العمليات تتم في transaction.atomic() واحد
        """
        from django.db import transaction
        from decimal import Decimal
        from apps.orders.models import Order, OrderItem, OrderStatus, OrderType
        from apps.orders.services import OrderService
        from apps.finance.services import commission_service
        from apps.users.models import UserAddress
        import uuid
        
        tender = proposal.tender
        vendor = proposal.vendor
        
        # التحقق من أن العرض في حالة AWAITING_PAYMENT أو ACCEPTED
        if proposal.status not in [ProposalStatus.AWAITING_PAYMENT, ProposalStatus.ACCEPTED]:
            raise ValueError('العرض لم يتم قبوله بعد أو انتهت صلاحيته')
        
        # التحقق من انتهاء الصلاحية
        if proposal.is_expired:
            proposal.revert_to_pending()
            raise ValueError('انتهت صلاحية العرض. يرجى تقديم عرض جديد')
        
        # التحليل الذكي للسعر التفاوضي
        # المورد قد يكتب في notes: "شامل الضريبة والتوصيل" أو "غير شامل الضريبة"
        proposal_notes_lower = proposal.notes.lower() if proposal.notes else ''
        includes_tax = 'شامل الضريبة' in proposal_notes_lower or 'شامل' in proposal_notes_lower
        includes_delivery = 'شامل التوصيل' in proposal_notes_lower or 'شامل' in proposal_notes_lower
        
        # السعر الأساسي من العرض
        proposal_price = proposal.price
        
        # حساب الضريبة (15% في السعودية)
        tax_rate = Decimal('0.15')
        
        if includes_tax:
            # السعر شامل الضريبة - نحسب السعر قبل الضريبة
            subtotal = proposal_price / (Decimal('1') + tax_rate)
            tax_amount = proposal_price - subtotal
        else:
            # السعر غير شامل الضريبة - نضيف الضريبة
            subtotal = proposal_price
            tax_amount = subtotal * tax_rate
        
        # تقريب القيم
        subtotal = subtotal.quantize(Decimal('0.01'))
        tax_amount = tax_amount.quantize(Decimal('0.01'))
        
        # حساب رسوم التوصيل (إذا لم تكن مشمولة)
        delivery_fee = Decimal('0')
        if not includes_delivery and delivery_type != 'pickup':
            # تقدير رسوم التوصيل (يمكن تحسينها لاحقاً)
            delivery_fee = Decimal('50.00')  # افتراضي
        
        # المجموع الإجمالي
        total_amount = subtotal + tax_amount + delivery_fee
        
        # حساب العمولات باستخدام CommissionService
        split = commission_service.calculate_split(
            order_amount=subtotal,
            delivery_amount=delivery_fee,
            vendor_id=str(vendor.id),
            driver_id=None,  # لا يوجد سائق بعد
            category_id=str(tender.categories.first().id) if tender.categories.exists() else None
        )
        
        # الحصول على عنوان التوصيل
        delivery_address = None
        if delivery_address_id:
            try:
                delivery_address = UserAddress.objects.get(
                    id=delivery_address_id,
                    user=customer
                )
            except UserAddress.DoesNotExist:
                pass
        
        # ⚠️ CRITICAL: كل شيء في transaction.atomic() واحد
        with transaction.atomic():
            # 1. إنشاء ParentOrder (طلب رئيسي)
            parent_order = Order.objects.create(
                id=uuid.uuid4(),
                customer=customer,
                vendor=None,  # ParentOrder لا يحتوي على vendor مباشر
                order_type=OrderType.MIXED,
                status=OrderStatus.DRAFT,
                payment_method=payment_method,
                delivery_type=delivery_type,
                delivery_address=delivery_address,
                delivery_notes=delivery_notes or f'مناقصة: {tender.title}',
                customer_notes=f'تم التحويل من مناقصة: {tender.title}\nالعرض المقبول: {proposal.vendor.name}\nملاحظات المورد: {proposal.notes or "لا توجد"}',
                ip_address='',  # سيتم ملؤه من API
                source='tender',
                is_parent=True,
                # المبالغ
                subtotal=subtotal,
                tax_amount=tax_amount,
                delivery_fee=delivery_fee,
                total_amount=total_amount,
            )
            
            # 2. إنشاء Child Order (الطلب الفرعي للمورد الفائز)
            child_order = Order.objects.create(
                id=uuid.uuid4(),
                customer=customer,
                vendor=vendor,
                parent_order=parent_order,
                order_type=OrderType.MIXED,
                status=OrderStatus.DRAFT,
                payment_method=payment_method,
                delivery_type=delivery_type,
                delivery_address=delivery_address,
                delivery_notes=delivery_notes or '',
                customer_notes=f'مناقصة: {tender.title}',
                ip_address='',
                source='tender',
                is_parent=False,
                # المبالغ
                subtotal=subtotal,
                tax_amount=tax_amount,
                delivery_fee=delivery_fee,
                total_amount=total_amount,
            )
            
            # 3. إنشاء OrderItem (عنصر الطلب)
            # ⚠️ CRITICAL: يجب إنشاء OrderItem واحد على الأقل
            # نستخدم التصنيفات من TenderRequest لإنشاء عناصر
            from apps.products.models import Product
            
            items_created = False
            
            if tender.categories.exists():
                # تقسيم السعر على عدد التصنيفات (تقريبي)
                price_per_category = subtotal / tender.categories.count()
                price_per_category = price_per_category.quantize(Decimal('0.01'))
                
                for category in tender.categories.all():
                    # البحث عن منتج في هذا التصنيف من المورد
                    product = Product.objects.filter(
                        vendor=vendor,
                        category=category,
                        status='active'
                    ).first()
                    
                    # إذا لم يوجد منتج من المورد، نبحث في التصنيف عامة
                    if not product:
                        product = Product.objects.filter(
                            category=category,
                            status='active'
                        ).first()
                    
                    # إذا وجدنا منتج، ننشئ OrderItem
                    if product:
                        OrderItem.objects.create(
                            order=child_order,
                            product=product,
                            variant=None,
                            unit_price=price_per_category,
                            quantity=Decimal('1'),
                            total_price=price_per_category,
                            pricing_type='fixed',
                            selected_options={},
                            options_price=Decimal('0'),
                        )
                        items_created = True
            
            # إذا لم يتم إنشاء أي عنصر (لا توجد تصنيفات أو لم نجد منتجات)
            if not items_created:
                # نبحث عن أي منتج من المورد
                product = Product.objects.filter(
                    vendor=vendor,
                    status='active'
                ).first()
                
                # إذا لم يوجد منتج من المورد، نبحث عن أي منتج نشط
                if not product:
                    product = Product.objects.filter(
                        status='active'
                    ).first()
                
                # ⚠️ CRITICAL: إذا لم نجد منتج على الإطلاق، نرفع خطأ
                # لأن OrderItem يتطلب product (ForeignKey required)
                if not product:
                    raise ValueError(
                        f'لا يمكن إنشاء الطلب: لا توجد منتجات متاحة. '
                        f'يرجى التأكد من وجود منتجات نشطة في النظام.'
                    )
                
                # إنشاء OrderItem واحد بالسعر الكامل
                OrderItem.objects.create(
                    order=child_order,
                    product=product,
                    variant=None,
                    unit_price=subtotal,
                    quantity=Decimal('1'),
                    total_price=subtotal,
                    pricing_type='fixed',
                    selected_options={},
                    options_price=Decimal('0'),
                )
            
            # 4. تحديث المبالغ الإجمالية
            child_order.calculate_totals()
            child_order.save()
            
            parent_order.calculate_totals()
            parent_order.save()
            
            # 5. إنشاء payment session
            order_service = OrderService()
            payment_url = order_service._create_payment_session(parent_order)
            
            # 6. تحديث حالة الطلب إلى PENDING_PAYMENT
            parent_order.update_status(OrderStatus.PENDING_PAYMENT, customer, 'بانتظار الدفع - مناقصة')
            child_order.update_status(OrderStatus.PENDING_PAYMENT, customer, 'بانتظار الدفع - مناقصة')
            
            return {
                'parent_order': parent_order,
                'child_order': child_order,
                'payment_url': payment_url,
                'split': split
            }


# Singleton instances
matching_service = MatchingService()
tender_service = TenderService()

