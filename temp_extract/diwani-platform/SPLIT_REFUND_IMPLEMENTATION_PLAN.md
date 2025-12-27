# خطة تنفيذ Split Refund System
## Split Refund Implementation Plan

**التاريخ:** 2025-01-XX  
**الحالة:** 🚀 **جاهز للتنفيذ**

---

## 📊 1. الاكتشافات المهمة (Key Findings)

### ✅ ما هو موجود في النظام:

#### 1.1. Order Model يحتوي على:
- ✅ `vendor_commission` - عمولة المورد
- ✅ `driver_commission` - عمولة السائق  
- ✅ `platform_commission` - عمولة المنصة
- ✅ `subtotal` - المجموع الفرعي
- ✅ `delivery_fee` - رسوم التوصيل
- ✅ `total_amount` - المبلغ الإجمالي

**هذا يعني:** يمكننا حساب Split Refund من Order مباشرة!

#### 1.2. Transaction Model يحتوي على:
- ✅ `metadata` - JSONField يحفظ split_details
- ✅ `tap_charge_id` - معرف الدفعة في Tap
- ✅ `order` - ForeignKey للطلب

**هذا يعني:** يمكننا استرجاع split details من Transaction.metadata

#### 1.3. VendorBalance موجود:
- ✅ `available_balance` - الرصيد المتاح
- ✅ `total_earned` - إجمالي الأرباح
- ✅ `total_withdrawn` - إجمالي المسحوب

**هذا يعني:** يمكننا خصم من الرصيد مباشرة

---

## 🎯 2. الحل المختار (Chosen Solution)

### 2.1. استراتيجية حساب Split Refund:

**الخيار 1:** إعادة حساب باستخدام `calculate_split()`
- ✅ دقيق
- ⚠️ يعتمد على نفس المنطق

**الخيار 2:** استرجاع من Order.vendor_commission, etc.
- ✅ أسرع
- ✅ يعتمد على القيم الفعلية المحفوظة
- ✅ يدعم التغييرات في المنطق

**الخيار المختار:** **الخيار 2** (استرجاع من Order)

### 2.2. استراتيجية الإرجاع:

**الخيار 1:** Tap يسترجع من destinations مباشرة
- ❌ Tap لا يدعم هذا

**الخيار 2:** Tap يسترجع المبلغ كاملاً للعميل، ثم نخصم من أرصدة الموردين
- ✅ يعمل مع Tap الحالي
- ✅ بسيط وآمن

**الخيار المختار:** **الخيار 2**

---

## 🏗️ 3. التصميم النهائي (Final Design)

### 3.1. حساب Split Refund:

```python
def calculate_split_refund(order: Order, refund_amount: Decimal) -> Dict:
    """
    حساب Split Refund من Order مباشرة
    
    المنطق:
    1. حساب نسبة refund_amount من total_amount
    2. تطبيق نفس النسبة على:
       - vendor_payout = subtotal - vendor_commission
       - driver_payout = delivery_fee - driver_commission
       - platform_revenue = vendor_commission + driver_commission
    """
    total = order.total_amount
    refund_ratio = refund_amount / total if total > 0 else Decimal('0')
    
    # حساب vendor_payout الأصلي
    vendor_payout_original = order.subtotal - order.vendor_commission
    
    # حساب driver_payout الأصلي
    driver_payout_original = (order.delivery_fee or Decimal('0')) - order.driver_commission
    
    # حساب platform_revenue الأصلي
    platform_revenue_original = order.vendor_commission + order.driver_commission
    
    # تطبيق النسبة
    vendor_refund = vendor_payout_original * refund_ratio
    driver_refund = driver_payout_original * refund_ratio
    platform_refund = platform_revenue_original * refund_ratio
    
    return {
        'customer_refund': refund_amount,
        'vendor_refund': vendor_refund,
        'driver_refund': driver_refund,
        'platform_refund': platform_refund,
        'refund_ratio': refund_ratio,
    }
```

### 3.2. Flow الكامل:

```
1. Customer requests refund
   ↓
2. calculate_split_refund() - حساب التوزيعات
   ↓
3. Create OrderRefund + RefundDistribution records
   ↓
4. If ParentOrder:
   - Create RefundApproval for each Child Order
   ↓
5. Send notification to vendor(s)
   ↓
6. Vendor approves/rejects
   ↓
7. If approved (or all approved for ParentOrder):
   ↓
8. process_refund():
   a. Tap refund full amount to customer
   b. Deduct vendor_refund from VendorBalance
   c. Deduct driver_refund from DriverBalance
   d. Deduct platform_refund from PlatformRevenue
   e. Update Ledger
   f. Update all statuses
```

---

## 📋 4. خطة التنفيذ التفصيلية

### Phase 1: Data Models (اليوم - 2 ساعات)

#### 1.1. RefundDistribution Model
```python
# apps/orders/models.py

class RefundDistribution(models.Model):
    class RecipientType(models.TextChoices):
        CUSTOMER = 'customer', 'العميل'
        VENDOR = 'vendor', 'المورد'
        DRIVER = 'driver', 'السائق'
        PLATFORM = 'platform', 'المنصة'
    
    class DistributionStatus(models.TextChoices):
        PENDING = 'pending', 'قيد الانتظار'
        APPROVED = 'approved', 'موافق عليه'
        PROCESSING = 'processing', 'قيد المعالجة'
        PROCESSED = 'processed', 'مُعالج'
        FAILED = 'failed', 'فاشل'
    
    id = UUIDField(primary_key=True)
    refund = ForeignKey(OrderRefund, related_name='distributions')
    
    recipient_type = CharField(choices=RecipientType.choices)
    recipient_id = UUIDField(null=True)  # vendor_id, driver_id
    
    original_amount = DecimalField  # المبلغ الأصلي
    refund_amount = DecimalField  # المبلغ المراد إرجاعه
    
    status = CharField(choices=DistributionStatus.choices, default='pending')
    
    tap_refund_id = CharField(blank=True)
    processed_at = DateTimeField(null=True)
    error_message = TextField(blank=True)
    
    created_at = DateTimeField(auto_now_add=True)
```

#### 1.2. RefundApproval Model
```python
# apps/orders/models.py

class RefundApproval(models.Model):
    class ApprovalStatus(models.TextChoices):
        PENDING = 'pending', 'قيد الانتظار'
        APPROVED = 'approved', 'موافق عليه'
        REJECTED = 'rejected', 'مرفوض'
        TIMEOUT = 'timeout', 'انتهت المدة'
    
    id = UUIDField(primary_key=True)
    refund = ForeignKey(OrderRefund, related_name='approvals')
    order = ForeignKey(Order)  # Child Order
    vendor = ForeignKey(Store)
    
    status = CharField(choices=ApprovalStatus.choices, default='pending')
    response_notes = TextField(blank=True)
    rejection_reason = TextField(blank=True)
    
    requested_at = DateTimeField(auto_now_add=True)
    responded_at = DateTimeField(null=True)
    expires_at = DateTimeField()  # 7 أيام
    
    auto_approved = BooleanField(default=False)
    
    class Meta:
        unique_together = [['refund', 'order']]
```

#### 1.3. تحديث OrderRefund Model
```python
# إضافة fields جديدة:
- requires_vendor_approval = BooleanField(default=True)
- auto_approve_after_days = IntegerField(default=7)
- split_details = JSONField(default=dict)  # لحفظ split calculation
```

### Phase 2: Service Layer (اليوم - 4 ساعات)

#### 2.1. SplitRefundService
```python
# apps/orders/services.py

class SplitRefundService:
    def calculate_split_refund(order, refund_amount) -> Dict
    def request_refund(order, customer, refund_amount, reason, ...) -> OrderRefund
    def approve_refund(refund, vendor, order=None, notes='') -> bool
    def reject_refund(refund, vendor, order=None, reason='') -> bool
    def process_refund(refund) -> bool
    def process_parent_order_refund(refund, parent_order) -> bool
    def _deduct_vendor_balance(vendor_id, amount) -> bool
    def _deduct_driver_balance(driver_id, amount) -> bool
    def _update_ledger(refund, distributions) -> bool
```

### Phase 3: API Endpoints (غداً - 3 ساعات)

#### 3.1. Customer Endpoints
- `POST /orders/{order_id}/refund/request`
- `GET /orders/{order_id}/refund/status`

#### 3.2. Vendor Endpoints
- `GET /orders/refunds/pending`
- `POST /orders/refunds/{refund_id}/approve`
- `POST /orders/refunds/{refund_id}/reject`

#### 3.3. Admin Endpoints
- `GET /admin/refunds`
- `POST /admin/refunds/{refund_id}/force-approve`

### Phase 4: Integration (غداً - 2 ساعات)

#### 4.1. تحديث OrderService
- استبدال `_process_refund()` باستخدام `SplitRefundService`

#### 4.2. تحديث Webhooks
- تحديث `handle_refund_created()` لدعم Split Refund

#### 4.3. تحديث Signals
- تحديث `handle_refund_requested()` لدعم Split Refund

---

## ⚠️ 5. التحديات والحلول

### Challenge 1: استرجاع Split Details
**الحل:** استخدام Order.vendor_commission, etc. مباشرة

### Challenge 2: Partial Refund
**الحل:** حساب نسبة refund_amount من total_amount وتطبيقها

### Challenge 3: Negative Balance
**الحل:** 
- التحقق قبل الخصم
- إذا الرصيد غير كافي، خصم من الرصيد المستقبلي
- تسجيل في Ledger

### Challenge 4: Vendor Approval Timeout
**الحل:**
- Celery task يفحص RefundApproval.expires_at يومياً
- Auto-approve بعد 7 أيام

---

## ✅ 6. Success Criteria

### Functional:
- ✅ حساب Split Refund صحيح
- ✅ Vendor Approval يعمل
- ✅ خصم من الأرصدة صحيح
- ✅ ParentOrder Refund يعمل
- ✅ Partial Refund يعمل

### Non-Functional:
- ✅ Atomic Transactions
- ✅ Rollback عند الفشل
- ✅ Logging شامل
- ✅ Error Handling

---

**تم التحقق من:** ✅  
**التاريخ:** 2025-01-XX  
**الحالة:** 🚀 **جاهز للتنفيذ** - ابدأ الآن! 🎯


