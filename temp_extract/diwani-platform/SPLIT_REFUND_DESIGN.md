# تصميم نظام Split Refund - الحل الكامل
## Split Refund System Design - Complete Solution

**التاريخ:** 2025-01-XX  
**الحالة:** 🎯 **تصميم الحل الكامل**

---

## 🎯 1. المتطلبات (Requirements)

### 1.1. Functional Requirements
1. ✅ حساب Split Refund بناءً على التوزيعات الأصلية
2. ✅ إرسال إشعار للمورد للموافقة
3. ✅ معالجة موافقة/رفض المورد
4. ✅ إرجاع المبلغ للعميل من Tap
5. ✅ خصم من رصيد المورد (vendor_payout)
6. ✅ خصم من رصيد السائق (driver_payout)
7. ✅ خصم من رصيد المنصة (platform_commission)
8. ✅ دعم ParentOrder مع Child Orders متعددة
9. ✅ دعم Partial Refund
10. ✅ تتبع حالة الإرجاع

### 1.2. Non-Functional Requirements
1. ✅ Atomic Transactions
2. ✅ Rollback عند الفشل
3. ✅ Logging شامل
4. ✅ Error Handling
5. ✅ Audit Trail

---

## 🏗️ 2. التصميم المعماري (Architecture Design)

### 2.1. Data Models

#### RefundDistribution Model (جديد)
```python
class RefundDistribution(models.Model):
    """
    توزيع الإرجاع على الأطراف
    
    يسجل كيف تم توزيع الإرجاع:
    - للعميل (من Tap)
    - من المورد (خصم من رصيده)
    - من السائق (خصم من رصيده)
    - من المنصة (خصم من عمولتها)
    """
    id = UUIDField(primary_key=True)
    
    refund = ForeignKey(OrderRefund, related_name='distributions')
    
    # المستلم/المخصوم منه
    recipient_type = CharField  # 'customer', 'vendor', 'driver', 'platform'
    recipient_id = UUIDField(null=True)  # vendor_id, driver_id, or None for platform
    
    # المبلغ
    original_amount = DecimalField  # المبلغ الأصلي الذي استلمه
    refund_amount = DecimalField  # المبلغ المراد إرجاعه/خصمه
    
    # الحالة
    status = CharField  # 'pending', 'approved', 'rejected', 'processed', 'failed'
    
    # Tap Integration
    tap_refund_id = CharField(blank=True)  # إذا كان Tap يدعم partial refund
    tap_transfer_id = CharField(blank=True)  # إذا كان Tap يسترجع من destination
    
    # التوقيت
    created_at = DateTimeField(auto_now_add=True)
    processed_at = DateTimeField(null=True)
    
    # الأخطاء
    error_message = TextField(blank=True)
    
    class Meta:
        db_table = 'refund_distributions'
        indexes = [
            Index(fields=['refund', 'recipient_type']),
            Index(fields=['status']),
        ]
```

#### RefundApproval Model (جديد)
```python
class RefundApproval(models.Model):
    """
    موافقة المورد على الإرجاع
    
    لكل Child Order في ParentOrder، نحتاج موافقة من المورد
    """
    id = UUIDField(primary_key=True)
    
    refund = ForeignKey(OrderRefund, related_name='approvals')
    order = ForeignKey(Order)  # Child Order
    vendor = ForeignKey(Store)
    
    # الحالة
    status = CharField  # 'pending', 'approved', 'rejected', 'timeout'
    
    # الرد
    response_notes = TextField(blank=True)
    rejection_reason = TextField(blank=True)
    
    # التوقيت
    requested_at = DateTimeField(auto_now_add=True)
    responded_at = DateTimeField(null=True)
    expires_at = DateTimeField()  # 7 أيام من الطلب
    
    # Auto-approval
    auto_approved = BooleanField(default=False)  # إذا انتهت المدة
    
    class Meta:
        db_table = 'refund_approvals'
        unique_together = [['refund', 'order']]
        indexes = [
            Index(fields=['refund', 'status']),
            Index(fields=['vendor', 'status']),
            Index(fields=['expires_at']),
        ]
```

### 2.2. Service Layer

#### SplitRefundService (جديد)
```python
class SplitRefundService:
    """
    خدمة معالجة Split Refunds
    
    يدير:
    - حساب Split Refund
    - إنشاء RefundDistribution records
    - إنشاء RefundApproval records
    - معالجة الموافقات
    - توزيع الإرجاع
    """
    
    def calculate_split_refund(
        self,
        order: Order,
        refund_amount: Decimal
    ) -> Dict[str, Decimal]:
        """
        حساب Split Refund
        
        يحسب:
        - vendor_refund: حصة المورد المراد خصمها
        - driver_refund: حصة السائق المراد خصمها
        - platform_refund: حصة المنصة المراد خصمها
        
        يعتمد على:
        - التوزيعات الأصلية من calculate_split()
        - نسبة refund_amount من total_amount
        """
        pass
    
    def request_refund(
        self,
        order: Order,
        customer: User,
        refund_amount: Decimal,
        reason: str,
        reason_details: str = '',
        evidence_images: List[str] = None
    ) -> OrderRefund:
        """
        طلب إرجاع
        
        الخطوات:
        1. التحقق من صحة الطلب
        2. حساب Split Refund
        3. إنشاء OrderRefund
        4. إنشاء RefundDistribution records
        5. إنشاء RefundApproval records (إذا كان ParentOrder)
        6. إرسال إشعارات
        """
        pass
    
    def approve_refund(
        self,
        refund: OrderRefund,
        vendor: Store,
        order: Order = None,
        notes: str = ''
    ) -> bool:
        """
        موافقة المورد على الإرجاع
        
        الخطوات:
        1. تحديث RefundApproval status
        2. التحقق من موافقة جميع الموردين (إذا ParentOrder)
        3. إذا وافق الجميع، بدء process_refund()
        """
        pass
    
    def reject_refund(
        self,
        refund: OrderRefund,
        vendor: Store,
        order: Order = None,
        reason: str = ''
    ) -> bool:
        """
        رفض المورد للإرجاع
        
        الخطوات:
        1. تحديث RefundApproval status
        2. إرسال إشعار للعميل
        3. إرسال إشعار للإدارة
        """
        pass
    
    def process_refund(
        self,
        refund: OrderRefund
    ) -> bool:
        """
        معالجة الإرجاع بعد الموافقة
        
        الخطوات:
        1. إرجاع المبلغ للعميل من Tap
        2. خصم من رصيد المورد
        3. خصم من رصيد السائق
        4. خصم من رصيد المنصة
        5. تحديث جميع الحسابات
        6. تحديث RefundDistribution status
        """
        pass
    
    def process_parent_order_refund(
        self,
        refund: OrderRefund,
        parent_order: Order
    ) -> bool:
        """
        معالجة إرجاع ParentOrder
        
        الخطوات:
        1. الحصول على جميع Child Orders
        2. لكل Child Order:
           - حساب Split Refund
           - خصم من رصيد المورد
        3. خصم من رصيد السائق (إذا كان مشترك)
        4. خصم من رصيد المنصة
        5. إرجاع المبلغ للعميل
        """
        pass
```

---

## 🔄 3. Flow Diagrams

### 3.1. Single Order Refund Flow

```
[Customer] Request Refund
    ↓
[SplitRefundService] calculate_split_refund()
    ↓
[SplitRefundService] request_refund()
    ↓
[Create] OrderRefund + RefundDistribution + RefundApproval
    ↓
[Send] Notification to Vendor
    ↓
[Vendor] Approve/Reject
    ↓
[If Approved] process_refund()
    ↓
[Tap] Refund to Customer
    ↓
[Deduct] Vendor Balance
    ↓
[Deduct] Driver Balance (if exists)
    ↓
[Deduct] Platform Revenue
    ↓
[Update] All Statuses
```

### 3.2. ParentOrder Refund Flow

```
[Customer] Request Refund for ParentOrder
    ↓
[SplitRefundService] request_refund(parent_order)
    ↓
[Find] All Child Orders
    ↓
[For Each Child Order]:
    - calculate_split_refund()
    - Create RefundDistribution
    - Create RefundApproval
    ↓
[Send] Notifications to All Vendors
    ↓
[Wait] For All Approvals (or timeout)
    ↓
[If All Approved] process_parent_order_refund()
    ↓
[Tap] Refund Full Amount to Customer
    ↓
[For Each Vendor]:
    - Deduct from Vendor Balance
    ↓
[Deduct] Driver Balance (if shared)
    ↓
[Deduct] Platform Revenue
    ↓
[Update] All Statuses
```

---

## 📋 4. Implementation Plan

### Phase 1: Data Models (اليوم)
1. ✅ إنشاء `RefundDistribution` model
2. ✅ إنشاء `RefundApproval` model
3. ✅ تحديث `OrderRefund` model (إضافة fields)
4. ✅ إنشاء migrations

### Phase 2: Service Layer (اليوم - غداً)
1. ✅ إنشاء `SplitRefundService` class
2. ✅ تطبيق `calculate_split_refund()`
3. ✅ تطبيق `request_refund()`
4. ✅ تطبيق `approve_refund()`
5. ✅ تطبيق `reject_refund()`
6. ✅ تطبيق `process_refund()`
7. ✅ تطبيق `process_parent_order_refund()`

### Phase 3: API Endpoints (غداً)
1. ✅ Customer: `POST /orders/{order_id}/refund/request`
2. ✅ Customer: `GET /orders/{order_id}/refund/status`
3. ✅ Vendor: `GET /orders/refunds/pending`
4. ✅ Vendor: `POST /orders/refunds/{refund_id}/approve`
5. ✅ Vendor: `POST /orders/refunds/{refund_id}/reject`
6. ✅ Admin: `GET /admin/refunds`
7. ✅ Admin: `POST /admin/refunds/{refund_id}/force-approve`

### Phase 4: Integration (غداً)
1. ✅ تحديث `OrderService._process_refund()` لاستخدام `SplitRefundService`
2. ✅ تحديث `VendorBalance` عند الإرجاع
3. ✅ تحديث `LedgerService` لتسجيل الإرجاع
4. ✅ تحديث Webhook handlers

### Phase 5: Notifications (غداً)
1. ✅ إشعار المورد عند طلب الإرجاع
2. ✅ إشعار العميل عند الموافقة/الرفض
3. ✅ إشعار الإدارة عند الرفض

### Phase 6: Testing (بعد غد)
1. ✅ Unit tests
2. ✅ Integration tests
3. ✅ E2E tests

---

## ⚠️ 5. التحديات والحلول (Challenges & Solutions)

### Challenge 1: Tap Connect لا يدعم Partial Refund للـ Destinations
**الحل:**
- إرجاع المبلغ كاملاً للعميل من Tap
- خصم من أرصدة الموردين والسائقين والمنصة داخلياً

### Challenge 2: Vendor Approval Timeout
**الحل:**
- سياسة timeout: 7 أيام
- بعد 7 أيام، auto-approve (يمكن تعطيله)
- إشعارات تذكيرية يومية

### Challenge 3: Partial Refund Calculation
**الحل:**
- حساب نسبة refund_amount من total_amount
- تطبيق نفس النسبة على جميع التوزيعات

### Challenge 4: Multi-Vendor Refund
**الحل:**
- موافقة من جميع الموردين
- إذا رفض أحدهم، يمكن للعميل رفع نزاع
- Admin يمكنه force-approve

### Challenge 5: Negative Balance
**الحل:**
- التحقق من رصيد المورد قبل الخصم
- إذا الرصيد غير كافي، خصم من الرصيد المستقبلي
- تسجيل في Ledger

---

## ✅ 6. Success Criteria

### Functional:
- ✅ يمكن للعميل طلب إرجاع
- ✅ يمكن للمورد الموافقة/الرفض
- ✅ يتم إرجاع المبلغ للعميل
- ✅ يتم خصم من أرصدة الموردين
- ✅ يتم خصم من رصيد السائق
- ✅ يتم خصم من رصيد المنصة
- ✅ يعمل مع ParentOrder و Child Orders

### Non-Functional:
- ✅ Atomic Transactions
- ✅ Rollback عند الفشل
- ✅ Logging شامل
- ✅ Error Handling
- ✅ Audit Trail

---

**تم التحقق من:** ✅  
**التاريخ:** 2025-01-XX  
**الحالة:** 🎯 **تصميم مكتمل** - جاهز للتنفيذ 🚀


