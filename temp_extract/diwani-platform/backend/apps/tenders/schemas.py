"""
Schemas للمناقصات (RFQ/Tenders)
===============================
"""

from decimal import Decimal
from datetime import datetime, date
from typing import Optional, List
from uuid import UUID

from ninja import Schema, ModelSchema
from pydantic import Field, field_serializer


# =============================================
# TenderRequest Schemas
# =============================================

class TenderRequestCreateSchema(Schema):
    """إنشاء مناقصة جديدة"""
    title: str = Field(..., description="عنوان المناقصة")
    description: str = Field(..., description="الوصف التفصيلي")
    latitude: float = Field(..., description="خط العرض")
    longitude: float = Field(..., description="خط الطول")
    location_address: str = Field(..., description="عنوان المشروع")
    city: str = Field(..., description="المدينة")
    district: Optional[str] = Field(None, description="الحي")
    category_ids: List[int] = Field(..., description="معرفات التصنيفات")
    budget_min: Optional[Decimal] = Field(None, description="الحد الأدنى للميزانية")
    budget_max: Optional[Decimal] = Field(None, description="الحد الأقصى للميزانية")
    deadline: datetime = Field(..., description="موعد إغلاق المناقصة")
    expected_start_date: Optional[date] = Field(None, description="تاريخ البدء المتوقع")
    expected_end_date: Optional[date] = Field(None, description="تاريخ الانتهاء المتوقع")
    attachments: Optional[List[str]] = Field(default=[], description="الملفات المرفقة")


class TenderRequestSchema(Schema):
    """معلومات المناقصة"""
    id: UUID
    title: str
    description: str
    location_address: str
    city: str
    district: Optional[str] = None
    budget_min: Optional[Decimal] = None
    budget_max: Optional[Decimal] = None
    deadline: datetime
    expected_start_date: Optional[date] = None
    expected_end_date: Optional[date] = None
    status: str
    views_count: int
    proposals_count: int
    created_at: datetime
    published_at: Optional[datetime] = None
    customer_name: Optional[str] = None
    categories: List[dict] = Field(default_factory=list)
    
    @classmethod
    def from_orm(cls, obj):
        """تحويل من Model إلى Schema"""
        return cls(
            id=obj.id,
            title=obj.title,
            description=obj.description,
            location_address=obj.location_address,
            city=obj.city,
            district=obj.district,
            budget_min=obj.budget_min,
            budget_max=obj.budget_max,
            deadline=obj.deadline,
            expected_start_date=obj.expected_start_date,
            expected_end_date=obj.expected_end_date,
            status=obj.status,
            views_count=obj.views_count,
            proposals_count=obj.proposals_count,
            created_at=obj.created_at,
            published_at=obj.published_at,
            customer_name=obj.customer.get_full_name() if obj.customer else None,
            categories=[{'id': cat.id, 'name': cat.name} for cat in obj.categories.all()]
        )


class TenderRequestDetailSchema(TenderRequestSchema):
    """تفاصيل المناقصة الكاملة"""
    attachments: List[str] = Field(default_factory=list)
    is_open: bool
    is_expired: bool
    
    @classmethod
    def from_orm(cls, obj):
        """تحويل من Model إلى Schema"""
        base_data = TenderRequestSchema.from_orm(obj)
        return cls(
            **base_data.model_dump(),
            attachments=obj.attachments or [],
            is_open=obj.is_open,
            is_expired=obj.is_expired
        )


# =============================================
# TenderProposal Schemas
# =============================================

class TenderProposalCreateSchema(Schema):
    """تقديم عرض سعر"""
    price: Decimal = Field(..., description="السعر المقترح")
    currency: str = Field(default="SAR", description="العملة")
    notes: Optional[str] = Field(None, description="ملاحظات")
    attachments: Optional[List[str]] = Field(default=[], description="ملفات عرض السعر")


class TenderProposalSchema(Schema):
    """معلومات العرض"""
    id: UUID
    tender_id: UUID
    vendor_id: UUID
    vendor_name: str
    vendor_logo: Optional[str] = None
    price: Decimal
    currency: str
    notes: Optional[str] = None
    status: str
    created_at: datetime
    submitted_at: datetime
    
    @classmethod
    def from_orm(cls, obj):
        """تحويل من Model إلى Schema"""
        vendor_logo = None
        if obj.vendor and obj.vendor.logo:
            try:
                vendor_logo = obj.vendor.logo.url
            except:
                pass
        
        return cls(
            id=obj.id,
            tender_id=obj.tender.id,
            vendor_id=obj.vendor.id,
            vendor_name=obj.vendor.name if obj.vendor else '',
            vendor_logo=vendor_logo,
            price=obj.price,
            currency=obj.currency,
            notes=obj.notes,
            status=obj.status,
            created_at=obj.created_at,
            submitted_at=obj.submitted_at
        )


class TenderProposalDetailSchema(TenderProposalSchema):
    """تفاصيل العرض الكاملة"""
    attachments: List[str] = Field(default_factory=list)
    is_accepted: bool
    
    @classmethod
    def from_orm(cls, obj):
        """تحويل من Model إلى Schema"""
        base_data = TenderProposalSchema.from_orm(obj)
        return cls(
            **base_data.model_dump(),
            attachments=obj.attachments or [],
            is_accepted=obj.is_accepted
        )


# =============================================
# Response Schemas
# =============================================

class TenderListResponse(Schema):
    """قائمة المناقصات"""
    items: List[TenderRequestSchema]
    total: int
    page: int
    page_size: int


class ProposalListResponse(Schema):
    """قائمة العروض"""
    items: List[TenderProposalSchema]
    total: int


class MessageResponse(Schema):
    """رسالة استجابة"""
    message: str
    success: bool = True


