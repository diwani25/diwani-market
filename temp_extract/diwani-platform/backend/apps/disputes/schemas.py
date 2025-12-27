"""
Schemas لنظام النزاعات
=====================
"""

from typing import Optional, List
from uuid import UUID
from ninja import Schema
from datetime import datetime


class DisputeTypeSchema(Schema):
    """نوع النزاع"""
    value: str
    label: str


class DisputeStatusSchema(Schema):
    """حالة النزاع"""
    value: str
    label: str


class DisputePrioritySchema(Schema):
    """أولوية النزاع"""
    value: str
    label: str


class DisputeResolutionSchema(Schema):
    """قرار النزاع"""
    value: str
    label: str


class DisputeEvidenceSchema(Schema):
    """دليل النزاع"""
    id: UUID
    file: str
    file_type: Optional[str] = None
    description: Optional[str] = None
    uploaded_by: UUID
    created_at: datetime


class DisputeMessageSchema(Schema):
    """رسالة النزاع"""
    id: UUID
    sender: UUID
    sender_name: str
    message: str
    is_internal: bool
    created_at: datetime


class DisputeCreateSchema(Schema):
    """إنشاء نزاع"""
    order_id: UUID
    dispute_type: str
    title: str
    description: str
    priority: Optional[str] = 'medium'


class DisputeUpdateSchema(Schema):
    """تحديث نزاع"""
    status: Optional[str] = None
    priority: Optional[str] = None
    resolution: Optional[str] = None
    resolution_notes: Optional[str] = None


class DisputeSchema(Schema):
    """نزاع"""
    id: UUID
    order_id: UUID
    order_number: Optional[str] = None
    customer: UUID
    customer_name: str
    vendor: UUID
    vendor_name: str
    dispute_type: str
    dispute_type_label: str
    status: str
    status_label: str
    priority: str
    priority_label: str
    title: str
    description: str
    resolution: Optional[str] = None
    resolution_label: Optional[str] = None
    resolution_notes: Optional[str] = None
    resolved_by: Optional[UUID] = None
    resolved_by_name: Optional[str] = None
    resolved_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    evidence_count: int = 0
    messages_count: int = 0


class DisputeDetailSchema(DisputeSchema):
    """تفاصيل النزاع"""
    evidence: List[DisputeEvidenceSchema] = []
    messages: List[DisputeMessageSchema] = []


class DisputeMessageCreateSchema(Schema):
    """إنشاء رسالة نزاع"""
    message: str
    is_internal: Optional[bool] = False


class DisputeResolveSchema(Schema):
    """حل نزاع"""
    resolution: str
    resolution_notes: str



