"""
API Endpoints للمناقصات (RFQ/Tenders)
=====================================
"""

from typing import List, Optional
from uuid import UUID

from django.contrib.gis.geos import Point
from django.http import HttpRequest
from django.shortcuts import get_object_or_404
from ninja import Router
from ninja.pagination import paginate, LimitOffsetPagination

from apps.users.auth import JWTAuth, VendorJWTAuth
from .models import TenderRequest, TenderProposal, TenderStatus, ProposalStatus
from .schemas import (
    TenderRequestCreateSchema,
    TenderRequestSchema,
    TenderRequestDetailSchema,
    TenderProposalCreateSchema,
    TenderProposalSchema,
    TenderProposalDetailSchema,
    TenderListResponse,
    ProposalListResponse,
    MessageResponse,
)
from .services import tender_service, matching_service


router = Router(tags=['المناقصات'])


# =============================================
# API العميل - Customer Tenders
# =============================================

@router.post('/tenders', response={201: TenderRequestSchema, 400: dict}, auth=JWTAuth())
def create_tender(request: HttpRequest, data: TenderRequestCreateSchema):
    """
    إنشاء مناقصة جديدة
    
    العميل ينشر طلباً معقداً (مثل: "مطلوب خرسانة وحديد لفيلا 400م")
    """
    try:
        # إنشاء Point من الإحداثيات
        location = Point(data.longitude, data.latitude, srid=4326)
        
        # إنشاء المناقصة
        tender = tender_service.create_tender(
            customer=request.auth,
            title=data.title,
            description=data.description,
            location=location,
            location_address=data.location_address,
            city=data.city,
            categories=data.category_ids,
            deadline=data.deadline,
            budget_min=data.budget_min,
            budget_max=data.budget_max,
            attachments=data.attachments or [],
        )
        
        return 201, TenderRequestSchema.from_orm(tender)
    
    except Exception as e:
        return 400, {'error': str(e), 'success': False}


@router.get('/tenders/my', response=List[TenderRequestSchema], auth=JWTAuth())
@paginate(LimitOffsetPagination)
def my_tenders(request: HttpRequest):
    """عرض مناقصاتي"""
    tenders = TenderRequest.objects.filter(
        customer=request.auth
    ).select_related('customer').prefetch_related('categories').order_by('-created_at')
    
    return list(tenders)


@router.get('/tenders/{tender_id}', response={200: TenderRequestDetailSchema, 404: dict}, auth=JWTAuth())
def get_tender(request: HttpRequest, tender_id: UUID):
    """تفاصيل المناقصة"""
    tender = get_object_or_404(
        TenderRequest.objects.select_related('customer').prefetch_related('categories'),
        id=tender_id
    )
    
    # زيادة عدد المشاهدات
    tender.increment_views()
    
    return 200, TenderRequestDetailSchema.from_orm(tender)


@router.post('/tenders/{tender_id}/publish', response={200: MessageResponse, 400: dict}, auth=JWTAuth())
def publish_tender(request: HttpRequest, tender_id: UUID):
    """
    نشر المناقصة وإرسال الإشعارات
    
    عند النشر، يتم إرسال إشعارات للموردين المناسبين فقط
    """
    tender = get_object_or_404(TenderRequest, id=tender_id, customer=request.auth)
    
    if tender.status != TenderStatus.DRAFT:
        return 400, {'error': 'المناقصة ليست في حالة مسودة', 'success': False}
    
    try:
        # نشر المناقصة وإرسال الإشعارات
        tender_service.publish_tender(tender)
        
        return 200, {
            'message': 'تم نشر المناقصة بنجاح وتم إرسال الإشعارات للموردين المناسبين',
            'success': True
        }
    
    except Exception as e:
        return 400, {'error': str(e), 'success': False}


@router.get('/tenders/{tender_id}/proposals', response=ProposalListResponse, auth=JWTAuth())
def get_tender_proposals(request: HttpRequest, tender_id: UUID):
    """قائمة العروض المقدمة للمناقصة"""
    tender = get_object_or_404(TenderRequest, id=tender_id, customer=request.auth)
    
    proposals = TenderProposal.objects.filter(
        tender=tender
    ).select_related('vendor', 'vendor__owner').order_by('price', '-created_at')
    
    return ProposalListResponse(
        items=[TenderProposalSchema.from_orm(p) for p in proposals],
        total=proposals.count()
    )


@router.post('/tenders/proposals/{proposal_id}/accept', response={200: dict, 400: dict}, auth=JWTAuth())
def accept_proposal(request: HttpRequest, proposal_id: UUID, delivery_address_id: str = None, delivery_type: str = 'standard', payment_method: str = 'card'):
    """
    قبول عرض مورد وتحويله لطلب آمن
    
    ⚠️ CRITICAL: هذه العملية تتم في transaction.atomic() واحد:
    1. قبول العرض (ACCEPTED)
    2. رفض باقي العروض (REJECTED)
    3. تحديث حالة المناقصة (AWARDED)
    4. إنشاء ParentOrder و Child Order
    5. تطبيق CommissionService و TaxService
    6. إنشاء payment session
    
    إما النجاح الكامل أو الفشل الكامل (Rollback تلقائي)
    """
    from django.db import transaction
    
    proposal = get_object_or_404(
        TenderProposal.objects.select_related('tender', 'vendor'),
        id=proposal_id
    )
    
    # التحقق من أن العميل هو صاحب المناقصة
    if proposal.tender.customer != request.auth:
        return 400, {'error': 'غير مصرح لك بقبول هذا العرض', 'success': False}
    
    if proposal.tender.status != TenderStatus.OPEN:
        return 400, {'error': 'المناقصة غير مفتوحة', 'success': False}
    
    if proposal.status != ProposalStatus.PENDING:
        return 400, {'error': 'العرض غير متاح للقبول', 'success': False}
    
    try:
        # ⚠️ CRITICAL: كل شيء في transaction.atomic() واحد
        with transaction.atomic():
            # 1. وضع العرض في حالة AWAITING_PAYMENT (وليس ACCEPTED)
            # ⚠️ CRITICAL: العرض لا يتحول إلى ACCEPTED إلا بعد الدفع الناجح
            proposal.mark_awaiting_payment()
            
            # 2. تحويل العرض إلى طلب آمن
            result = tender_service.convert_to_order(
                proposal=proposal,
                customer=request.auth,
                delivery_address_id=delivery_address_id,
                delivery_type=delivery_type,
                payment_method=payment_method,
            )
            
            return 200, {
                'message': f'تم قبول عرض {proposal.vendor.name} وتحويله لطلب بنجاح',
                'success': True,
                'parent_order_id': str(result['parent_order'].id),
                'parent_order_number': result['parent_order'].order_number,
                'child_order_id': str(result['child_order'].id),
                'child_order_number': result['child_order'].order_number,
                'payment_url': result['payment_url'],
                'total_amount': str(result['parent_order'].total_amount),
                'split': {
                    'vendor_payout': str(result['split']['vendor_payout']),
                    'platform_revenue': str(result['split']['platform_revenue']),
                }
            }
    
    except Exception as e:
        import logging
        logger = logging.getLogger(__name__)
        logger.error(f'Failed to accept proposal and convert to order: {e}', exc_info=True)
        return 400, {'error': str(e), 'success': False}


# =============================================
# API المورد - Vendor Opportunities
# =============================================

@router.get('/tenders/opportunities', response=List[dict], auth=VendorJWTAuth())
@paginate(LimitOffsetPagination)
def get_opportunities(request: HttpRequest):
    """
    عرض الفرص المتاحة للمورد مع Match Score
    
    يعرض المناقصات التي:
    1. مفتوحة (OPEN)
    2. لم تنتهي (deadline > now)
    3. تطابق نشاط المورد (Smart Matching)
    
    ⚠️ CRITICAL: يعرض Match Score وسبب المطابقة (شفافية كاملة)
    """
    vendor_user = request.auth
    vendor = vendor_user.vendor_profile.store if hasattr(vendor_user, 'vendor_profile') else None
    
    if not vendor:
        return []
    
    # الحصول على المناقصات المفتوحة
    open_tenders = TenderRequest.objects.filter(
        status=TenderStatus.OPEN
    ).select_related('customer').prefetch_related('categories')
    
    # استخدام Smart Matching مع Scores
    opportunities = []
    for tender in open_tenders:
        # استخدام Smart Matching Service مع return_scores
        scored_vendors = matching_service.find_matching_vendors(
            tender,
            max_distance_km=50,
            limit=100,
            return_scores=True
        )
        
        # البحث عن المورد في القائمة
        for scored_vendor, score, reasons in scored_vendors:
            if scored_vendor.id == vendor.id:
                # إضافة Match Score و Reasons
                tender_data = TenderRequestSchema.from_orm(tender)
                opportunities.append({
                    **tender_data.model_dump(),
                    'match_score': score['total'],
                    'match_details': score,
                    'match_reasons': reasons,
                    'opportunity_level': 'عالية' if score['total'] >= 80 else 'متوسطة' if score['total'] >= 60 else 'منخفضة'
                })
                break
    
    # ترتيب حسب Match Score
    opportunities.sort(key=lambda x: x['match_score'], reverse=True)
    
    return opportunities


@router.get('/tenders/{tender_id}/details', response={200: TenderRequestDetailSchema, 404: dict}, auth=VendorJWTAuth())
def get_tender_details(request: HttpRequest, tender_id: UUID):
    """تفاصيل المناقصة للمورد"""
    tender = get_object_or_404(
        TenderRequest.objects.select_related('customer').prefetch_related('categories'),
        id=tender_id,
        status=TenderStatus.OPEN
    )
    
    # زيادة عدد المشاهدات
    tender.increment_views()
    
    return 200, TenderRequestDetailSchema.from_orm(tender)


@router.post('/tenders/{tender_id}/bid', response={201: TenderProposalSchema, 400: dict}, auth=VendorJWTAuth())
def submit_proposal(request: HttpRequest, tender_id: UUID, data: TenderProposalCreateSchema):
    """
    تقديم عرض سعر
    
    المورد يقدم عرض سعر للمناقصة
    """
    vendor_user = request.auth
    vendor = vendor_user.vendor_profile.store if hasattr(vendor_user, 'vendor_profile') else None
    
    if not vendor:
        return 400, {'error': 'المستخدم ليس مورداً', 'success': False}
    
    tender = get_object_or_404(TenderRequest, id=tender_id, status=TenderStatus.OPEN)
    
    # التحقق من أن المناقصة لم تنتهي
    if tender.is_expired:
        return 400, {'error': 'انتهت فترة تقديم العروض', 'success': False}
    
    try:
        # تقديم العرض
        proposal = tender_service.create_proposal(
            tender=tender,
            vendor=vendor,
            price=data.price,
            notes=data.notes or '',
            attachments=data.attachments or [],
        )
        
        return 201, TenderProposalSchema.from_orm(proposal)
    
    except Exception as e:
        return 400, {'error': str(e), 'success': False}


@router.get('/tenders/my-proposals', response=List[TenderProposalSchema], auth=VendorJWTAuth())
@paginate(LimitOffsetPagination)
def my_proposals(request: HttpRequest):
    """عروضي المقدمة"""
    vendor_user = request.auth
    vendor = vendor_user.vendor_profile.store if hasattr(vendor_user, 'vendor_profile') else None
    
    if not vendor:
        return []
    
    proposals = TenderProposal.objects.filter(
        vendor=vendor
    ).select_related('tender', 'vendor').order_by('-created_at')
    
    return list(proposals)


# ------------------------------------------------
# File Upload Endpoint for Tender Attachments
# ------------------------------------------------
@router.post('/tenders/upload', response={201: MessageResponse, 400: dict}, auth=JWTAuth())
def upload_tender_attachments(request: HttpRequest):
    """Accept multipart/form-data files and return their URLs.
    Expected fields: files (multiple)
    """
    try:
        uploaded_files = request.FILES.getlist('files')
        if not uploaded_files:
            return 400, {'error': 'No files provided', 'success': False}
        urls = []
        from django.core.files.storage import default_storage
        for f in uploaded_files:
            path = default_storage.save(f'attachments/{f.name}', f)
            url = default_storage.url(path)
            urls.append(url)
        return 201, {'message': 'Files uploaded', 'urls': urls, 'success': True}
    except Exception as e:
        return 400, {'error': str(e), 'success': False}

@router.post('/tenders/proposals/{proposal_id}/withdraw', response={200: MessageResponse, 400: dict}, auth=VendorJWTAuth())
def withdraw_proposal(request: HttpRequest, proposal_id: UUID):
    """سحب عرض سعر"""
    vendor_user = request.auth
    vendor = vendor_user.vendor_profile.store if hasattr(vendor_user, 'vendor_profile') else None
    
    if not vendor:
        return 400, {'error': 'المستخدم ليس مورداً', 'success': False}
    
    proposal = get_object_or_404(TenderProposal, id=proposal_id, vendor=vendor)
    
    if proposal.status != ProposalStatus.PENDING:
        return 400, {'error': 'لا يمكن سحب هذا العرض', 'success': False}
    
    try:
        proposal.withdraw()
        
        return 200, {
            'message': 'تم سحب العرض بنجاح',
            'success': True
        }
    
    except Exception as e:
        return 400, {'error': str(e), 'success': False}


