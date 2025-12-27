"""
API النزاعات
============

Django Ninja API لإدارة النزاعات
"""

from typing import List, Optional
from uuid import UUID

from django.http import HttpRequest
from django.shortcuts import get_object_or_404
from django.db import transaction
from django.utils import timezone
from ninja import Router, Schema
from ninja.pagination import paginate, LimitOffsetPagination
from ninja import File
from ninja.files import UploadedFile

from .models import (
    Dispute, DisputeEvidence, DisputeMessage,
    DisputeType, DisputeStatus, DisputePriority, DisputeResolution
)
from .schemas import (
    DisputeSchema, DisputeDetailSchema, DisputeCreateSchema,
    DisputeUpdateSchema, DisputeMessageCreateSchema,
    DisputeResolveSchema, DisputeEvidenceSchema, DisputeMessageSchema
)
from .services import DisputeService
from apps.orders.models import Order
from apps.users.auth import JWTAuth, VendorJWTAuth, AdminJWTAuth
from apps.users.models import User
from apps.stores.models import Store


router = Router(tags=['النزاعات'])

# Initialize service
dispute_service = DisputeService()


# =============================================
# Helper Functions
# =============================================

def get_dispute_choices():
    """الحصول على خيارات النزاعات"""
    return {
        'types': [{'value': k, 'label': v} for k, v in DisputeType.choices],
        'statuses': [{'value': k, 'label': v} for k, v in DisputeStatus.choices],
        'priorities': [{'value': k, 'label': v} for k, v in DisputePriority.choices],
        'resolutions': [{'value': k, 'label': v} for k, v in DisputeResolution.choices],
    }


# =============================================
# API العميل - Customer Disputes
# =============================================

@router.post('/disputes', response={200: DisputeSchema, 400: dict}, auth=JWTAuth(), tags=['نزاعات العميل'])
@transaction.atomic
def create_dispute(request: HttpRequest, data: DisputeCreateSchema):
    """
    إنشاء نزاع جديد
    
    يسمح للعميل برفع نزاع على طلب
    """
    user = request.auth
    
    # التحقق من الطلب
    order = get_object_or_404(Order, id=data.order_id)
    
    # التحقق من أن الطلب للعميل
    if order.customer != user:
        return 403, {'error': 'ليس لديك صلاحية للوصول لهذا الطلب'}
    
    # 🔑 معالجة ParentOrder: إذا كان ParentOrder، يجب تحديد child_order
    if order.is_parent:
        return 400, {
            'error': 'لا يمكن رفع نزاع على طلب رئيسي مباشرة',
            'message': 'يرجى تحديد طلب فرعي (child_order) لرفع النزاع عليه',
            'child_orders': [
                {
                    'id': str(child.id),
                    'order_number': child.order_number or str(child.id),
                    'vendor_name': child.vendor.name if child.vendor else None,
                }
                for child in order.child_orders.all()
            ]
        }
    
    try:
        # استخدام DisputeService لإنشاء النزاع
        # 🔑 تحويل priority إلى string إذا كان tuple
        priority_value = data.priority
        if isinstance(priority_value, tuple):
            priority_value = priority_value[0]  # أخذ القيمة الأولى من tuple
        priority_value = priority_value or DisputePriority.MEDIUM
        
        dispute = dispute_service.create_dispute(
            order=order,
            customer=user,
            dispute_type=data.dispute_type,
            title=data.title,
            description=data.description,
            priority=priority_value,
        )
    except ValueError as e:
        return 400, {'error': str(e)}
    except Exception as e:
        return 500, {'error': f'حدث خطأ أثناء إنشاء النزاع: {str(e)}'}
    
    # إرجاع النزاع
    return 200, {
        'id': dispute.id,
        'order_id': dispute.order.id,
        'order_number': dispute.order.order_number or str(dispute.order.id),
        'customer': dispute.customer.id,
        'customer_name': f"{dispute.customer.first_name} {dispute.customer.last_name}",
        'vendor': dispute.vendor.id,
        'vendor_name': dispute.vendor.name,
        'dispute_type': dispute.dispute_type,
        'dispute_type_label': dispute.get_dispute_type_display(),
        'status': dispute.status,
        'status_label': dispute.get_status_display(),
        'priority': dispute.priority,
        'priority_label': dispute.get_priority_display(),
        'title': dispute.title,
        'description': dispute.description,
        'resolution': dispute.resolution,
        'resolution_label': dispute.get_resolution_display() if dispute.resolution else None,
        'resolution_notes': dispute.resolution_notes,
        'resolved_by': dispute.resolved_by.id if dispute.resolved_by else None,
        'resolved_by_name': f"{dispute.resolved_by.first_name} {dispute.resolved_by.last_name}" if dispute.resolved_by else None,
        'resolved_at': dispute.resolved_at,
        'created_at': dispute.created_at,
        'updated_at': dispute.updated_at,
        'evidence_count': dispute.evidence.count(),
        'messages_count': dispute.messages.count(),
    }


@router.get('/disputes', response=List[DisputeSchema], auth=JWTAuth(), tags=['نزاعات العميل'])
@paginate(LimitOffsetPagination)
def list_customer_disputes(request: HttpRequest):
    """قائمة نزاعات العميل"""
    user = request.auth
    
    disputes = Dispute.objects.filter(customer=user).select_related(
        'order', 'vendor', 'resolved_by'
    ).prefetch_related('evidence', 'messages').order_by('-created_at')
    
    return [
        {
            'id': d.id,
            'order_id': d.order.id,
            'order_number': d.order.order_number or str(d.order.id),
            'customer': d.customer.id,
            'customer_name': f"{d.customer.first_name} {d.customer.last_name}",
            'vendor': d.vendor.id,
            'vendor_name': d.vendor.name,
            'dispute_type': d.dispute_type,
            'dispute_type_label': d.get_dispute_type_display(),
            'status': d.status,
            'status_label': d.get_status_display(),
            'priority': d.priority,
            'priority_label': d.get_priority_display(),
            'title': d.title,
            'description': d.description,
            'resolution': d.resolution,
            'resolution_label': d.get_resolution_display() if d.resolution else None,
            'resolution_notes': d.resolution_notes,
            'resolved_by': d.resolved_by.id if d.resolved_by else None,
            'resolved_by_name': f"{d.resolved_by.first_name} {d.resolved_by.last_name}" if d.resolved_by else None,
            'resolved_at': d.resolved_at,
            'created_at': d.created_at,
            'updated_at': d.updated_at,
            'evidence_count': d.evidence.count(),
            'messages_count': d.messages.count(),
        }
        for d in disputes
    ]


@router.get('/disputes/{dispute_id}', response={200: DisputeDetailSchema, 404: dict}, auth=JWTAuth(), tags=['نزاعات العميل'])
def get_dispute_detail(request: HttpRequest, dispute_id: UUID):
    """تفاصيل نزاع"""
    user = request.auth
    
    dispute = get_object_or_404(
        Dispute.objects.select_related('order', 'vendor', 'resolved_by').prefetch_related('evidence', 'messages'),
        id=dispute_id
    )
    
    # التحقق من الصلاحية
    if dispute.customer != user and not (user.is_staff or user.is_admin_user):
        return 403, {'error': 'ليس لديك صلاحية للوصول لهذا النزاع'}
    
    return 200, {
        'id': dispute.id,
        'order_id': dispute.order.id,
        'order_number': dispute.order.order_number or str(dispute.order.id),
        'customer': dispute.customer.id,
        'customer_name': f"{dispute.customer.first_name} {dispute.customer.last_name}",
        'vendor': dispute.vendor.id,
        'vendor_name': dispute.vendor.name,
        'dispute_type': dispute.dispute_type,
        'dispute_type_label': dispute.get_dispute_type_display(),
        'status': dispute.status,
        'status_label': dispute.get_status_display(),
        'priority': dispute.priority,
        'priority_label': dispute.get_priority_display(),
        'title': dispute.title,
        'description': dispute.description,
        'resolution': dispute.resolution,
        'resolution_label': dispute.get_resolution_display() if dispute.resolution else None,
        'resolution_notes': dispute.resolution_notes,
        'resolved_by': dispute.resolved_by.id if dispute.resolved_by else None,
        'resolved_by_name': f"{dispute.resolved_by.first_name} {dispute.resolved_by.last_name}" if dispute.resolved_by else None,
        'resolved_at': dispute.resolved_at,
        'created_at': dispute.created_at,
        'updated_at': dispute.updated_at,
        'evidence_count': dispute.evidence.count(),
        'messages_count': dispute.messages.count(),
        'evidence': [
            {
                'id': e.id,
                'file': e.file.url if e.file else '',
                'file_type': e.file_type,
                'description': e.description,
                'uploaded_by': e.uploaded_by.id,
                'created_at': e.created_at,
            }
            for e in dispute.evidence.all()
        ],
        'messages': [
            {
                'id': m.id,
                'sender': m.sender.id,
                'sender_name': f"{m.sender.first_name} {m.sender.last_name}",
                'message': m.message,
                'is_internal': m.is_internal,
                'created_at': m.created_at,
            }
            for m in dispute.messages.all()
        ],
    }


@router.post('/disputes/{dispute_id}/evidence', response={200: DisputeEvidenceSchema, 400: dict}, auth=JWTAuth(), tags=['نزاعات العميل'])
@transaction.atomic
def upload_dispute_evidence(request: HttpRequest, dispute_id: UUID, file: UploadedFile = File(...), description: str = ''):
    """رفع دليل للنزاع"""
    user = request.auth
    
    # التحقق من نوع الملف
    allowed_types = [
        'image/jpeg', 'image/png', 'image/webp', 'image/gif',
        'application/pdf',
        'video/mp4', 'video/webm', 'video/quicktime',
    ]
    if file.content_type not in allowed_types:
        return 400, {'error': 'نوع الملف غير مدعوم. الأنواع المسموحة: صور، PDF، فيديو'}
    
    # التحقق من حجم الملف (50MB للفيديو، 10MB للباقي)
    max_size = 50 * 1024 * 1024 if file.content_type.startswith('video/') else 10 * 1024 * 1024
    if file.size > max_size:
        max_mb = 50 if file.content_type.startswith('video/') else 10
        return 400, {'error': f'حجم الملف أكبر من {max_mb}MB'}
    
    dispute = get_object_or_404(Dispute, id=dispute_id)
    
    # التحقق من الصلاحية
    if dispute.customer != user and dispute.vendor.owner != user and not (user.is_staff or user.is_admin_user):
        return 403, {'error': 'ليس لديك صلاحية لرفع دليل لهذا النزاع'}
    
    # إنشاء الدليل
    evidence = DisputeEvidence.objects.create(
        dispute=dispute,
        uploaded_by=user,
        file=file,
        file_type=file.content_type or '',
        description=description,
    )
    
    return 200, {
        'id': evidence.id,
        'file': evidence.file.url if evidence.file else '',
        'file_type': evidence.file_type,
        'description': evidence.description,
        'uploaded_by': evidence.uploaded_by.id,
        'created_at': evidence.created_at,
    }


@router.post('/disputes/{dispute_id}/messages', response={200: DisputeMessageSchema, 400: dict}, auth=JWTAuth(), tags=['نزاعات العميل'])
@transaction.atomic
def add_dispute_message(request: HttpRequest, dispute_id: UUID, data: DisputeMessageCreateSchema):
    """إضافة رسالة للنزاع"""
    user = request.auth
    
    dispute = get_object_or_404(Dispute, id=dispute_id)
    
    # التحقق من الصلاحية
    if dispute.customer != user and dispute.vendor.owner != user and not (user.is_staff or user.is_admin_user):
        return 403, {'error': 'ليس لديك صلاحية لإضافة رسالة لهذا النزاع'}
    
    # إنشاء الرسالة
    message = DisputeMessage.objects.create(
        dispute=dispute,
        sender=user,
        message=data.message,
        is_internal=data.is_internal if (user.is_staff or user.is_admin_user) else False,
    )
    
    return 200, {
        'id': message.id,
        'sender': message.sender.id,
        'sender_name': f"{message.sender.first_name} {message.sender.last_name}",
        'message': message.message,
        'is_internal': message.is_internal,
        'created_at': message.created_at,
    }


# =============================================
# API المورد - Vendor Disputes
# =============================================

@router.get('/vendor/disputes', response=List[DisputeSchema], auth=VendorJWTAuth(), tags=['نزاعات المورد'])
@paginate(LimitOffsetPagination)
def list_vendor_disputes(request: HttpRequest):
    """قائمة نزاعات المورد"""
    user = request.auth
    
    # الحصول على متاجر المورد
    vendor_stores = Store.objects.filter(owner=user)
    
    disputes = Dispute.objects.filter(vendor__in=vendor_stores).select_related(
        'order', 'customer', 'resolved_by'
    ).prefetch_related('evidence', 'messages').order_by('-created_at')
    
    return [
        {
            'id': d.id,
            'order_id': d.order.id,
            'order_number': d.order.order_number or str(d.order.id),
            'customer': d.customer.id,
            'customer_name': f"{d.customer.first_name} {d.customer.last_name}",
            'vendor': d.vendor.id,
            'vendor_name': d.vendor.name,
            'dispute_type': d.dispute_type,
            'dispute_type_label': d.get_dispute_type_display(),
            'status': d.status,
            'status_label': d.get_status_display(),
            'priority': d.priority,
            'priority_label': d.get_priority_display(),
            'title': d.title,
            'description': d.description,
            'resolution': d.resolution,
            'resolution_label': d.get_resolution_display() if d.resolution else None,
            'resolution_notes': d.resolution_notes,
            'resolved_by': d.resolved_by.id if d.resolved_by else None,
            'resolved_by_name': f"{d.resolved_by.first_name} {d.resolved_by.last_name}" if d.resolved_by else None,
            'resolved_at': d.resolved_at,
            'created_at': d.created_at,
            'updated_at': d.updated_at,
            'evidence_count': d.evidence.count(),
            'messages_count': d.messages.count(),
        }
        for d in disputes
    ]


# =============================================
# API الإدارة - Admin Disputes
# =============================================

@router.get('/admin/disputes', response=List[DisputeSchema], auth=AdminJWTAuth(), tags=['إدارة النزاعات'])
@paginate(LimitOffsetPagination)
def list_all_disputes(request: HttpRequest, status: Optional[str] = None, priority: Optional[str] = None):
    """قائمة جميع النزاعات (للإدارة)"""
    disputes = Dispute.objects.all().select_related(
        'order', 'customer', 'vendor', 'resolved_by'
    ).prefetch_related('evidence', 'messages').order_by('-created_at')
    
    if status:
        disputes = disputes.filter(status=status)
    if priority:
        disputes = disputes.filter(priority=priority)
    
    return [
        {
            'id': d.id,
            'order_id': d.order.id,
            'order_number': d.order.order_number or str(d.order.id),
            'customer': d.customer.id,
            'customer_name': f"{d.customer.first_name} {d.customer.last_name}",
            'vendor': d.vendor.id,
            'vendor_name': d.vendor.name,
            'dispute_type': d.dispute_type,
            'dispute_type_label': d.get_dispute_type_display(),
            'status': d.status,
            'status_label': d.get_status_display(),
            'priority': d.priority,
            'priority_label': d.get_priority_display(),
            'title': d.title,
            'description': d.description,
            'resolution': d.resolution,
            'resolution_label': d.get_resolution_display() if d.resolution else None,
            'resolution_notes': d.resolution_notes,
            'resolved_by': d.resolved_by.id if d.resolved_by else None,
            'resolved_by_name': f"{d.resolved_by.first_name} {d.resolved_by.last_name}" if d.resolved_by else None,
            'resolved_at': d.resolved_at,
            'created_at': d.created_at,
            'updated_at': d.updated_at,
            'evidence_count': d.evidence.count(),
            'messages_count': d.messages.count(),
        }
        for d in disputes
    ]


@router.put('/admin/disputes/{dispute_id}', response={200: DisputeSchema, 400: dict}, auth=AdminJWTAuth(), tags=['إدارة النزاعات'])
@transaction.atomic
def update_dispute(request: HttpRequest, dispute_id: UUID, data: DisputeUpdateSchema):
    """تحديث نزاع (للإدارة)"""
    dispute = get_object_or_404(Dispute, id=dispute_id)
    
    old_status = dispute.status
    
    if data.status:
        try:
            dispute = dispute_service.update_dispute_status(
                dispute=dispute,
                status=data.status,
                updated_by=request.auth
            )
        except ValueError as e:
            return 400, {'error': str(e)}
    if data.priority:
        dispute.priority = data.priority
    if data.resolution:
        dispute.resolution = data.resolution
    if data.resolution_notes is not None:
        dispute.resolution_notes = data.resolution_notes
    
    dispute.save()
    
    return 200, {
        'id': dispute.id,
        'order_id': dispute.order.id,
        'order_number': dispute.order.order_number or str(dispute.order.id),
        'customer': dispute.customer.id,
        'customer_name': f"{dispute.customer.first_name} {dispute.customer.last_name}",
        'vendor': dispute.vendor.id,
        'vendor_name': dispute.vendor.name,
        'dispute_type': dispute.dispute_type,
        'dispute_type_label': dispute.get_dispute_type_display(),
        'status': dispute.status,
        'status_label': dispute.get_status_display(),
        'priority': dispute.priority,
        'priority_label': dispute.get_priority_display(),
        'title': dispute.title,
        'description': dispute.description,
        'resolution': dispute.resolution,
        'resolution_label': dispute.get_resolution_display() if dispute.resolution else None,
        'resolution_notes': dispute.resolution_notes,
        'resolved_by': dispute.resolved_by.id if dispute.resolved_by else None,
        'resolved_by_name': f"{dispute.resolved_by.first_name} {dispute.resolved_by.last_name}" if dispute.resolved_by else None,
        'resolved_at': dispute.resolved_at,
        'created_at': dispute.created_at,
        'updated_at': dispute.updated_at,
        'evidence_count': dispute.evidence.count(),
        'messages_count': dispute.messages.count(),
    }


@router.post('/admin/disputes/{dispute_id}/resolve', response={200: DisputeSchema, 400: dict}, auth=AdminJWTAuth(), tags=['إدارة النزاعات'])
@transaction.atomic
def resolve_dispute(request: HttpRequest, dispute_id: UUID, data: DisputeResolveSchema):
    """حل نزاع (للإدارة)"""
    dispute = get_object_or_404(Dispute, id=dispute_id)
    
    try:
        # استخدام DisputeService لحل النزاع
        dispute = dispute_service.resolve_dispute(
            dispute=dispute,
            resolution=data.resolution,
            resolution_notes=data.resolution_notes,
            resolved_by=request.auth
        )
    except ValueError as e:
        return 400, {'error': str(e)}
    except Exception as e:
        return 500, {'error': f'حدث خطأ أثناء حل النزاع: {str(e)}'}
    
    return 200, {
        'id': dispute.id,
        'order_id': dispute.order.id,
        'order_number': dispute.order.order_number or str(dispute.order.id),
        'customer': dispute.customer.id,
        'customer_name': f"{dispute.customer.first_name} {dispute.customer.last_name}",
        'vendor': dispute.vendor.id,
        'vendor_name': dispute.vendor.name,
        'dispute_type': dispute.dispute_type,
        'dispute_type_label': dispute.get_dispute_type_display(),
        'status': dispute.status,
        'status_label': dispute.get_status_display(),
        'priority': dispute.priority,
        'priority_label': dispute.get_priority_display(),
        'title': dispute.title,
        'description': dispute.description,
        'resolution': dispute.resolution,
        'resolution_label': dispute.get_resolution_display() if dispute.resolution else None,
        'resolution_notes': dispute.resolution_notes,
        'resolved_by': dispute.resolved_by.id if dispute.resolved_by else None,
        'resolved_by_name': f"{dispute.resolved_by.first_name} {dispute.resolved_by.last_name}" if dispute.resolved_by else None,
        'resolved_at': dispute.resolved_at,
        'created_at': dispute.created_at,
        'updated_at': dispute.updated_at,
        'evidence_count': dispute.evidence.count(),
        'messages_count': dispute.messages.count(),
    }


@router.get('/disputes/choices', response=dict, tags=['النزاعات'])
def get_dispute_choices_endpoint(request: HttpRequest):
    """الحصول على خيارات النزاعات"""
    return get_dispute_choices()


