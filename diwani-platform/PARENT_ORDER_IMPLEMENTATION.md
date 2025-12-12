# 🎯 ParentOrder Implementation - تنفيذ الطلب الرئيسي

**التاريخ:** 2025-12-10  
**الحالة:** ✅ **تم التنفيذ**

---

## 📋 ما تم إنجازه

### 1. ✅ ParentOrder Model Fields

تم إضافة الحقول التالية لـ `Order` Model:

```python
# Parent/Child Orders - للطلبات المتعددة من عدة موردين
parent_order = models.ForeignKey(
    'self',
    on_delete=models.CASCADE,
    null=True,
    blank=True,
    related_name='child_orders',
    verbose_name='الطلب الرئيسي'
)
is_parent = models.BooleanField(
    default=False,
    verbose_name='هل هو طلب رئيسي'
)
```

**التغييرات:**
- ✅ `parent_order`: ForeignKey للربط بالطلب الرئيسي
- ✅ `is_parent`: Boolean لتحديد إذا كان الطلب رئيسياً
- ✅ `vendor`: أصبح `null=True, blank=True` لدعم ParentOrder (الذي لا يحتوي على vendor مباشر)
- ✅ Indexes: تم إضافة indexes لـ `parent_order` و `is_parent`

---

### 2. ✅ Helper Methods

تم إضافة Methods مفيدة للـ Order Model:

```python
@property
def is_child_order(self) -> bool:
    """هل هذا الطلب طلب فرعي"""
    return self.parent_order is not None

@property
def has_children(self) -> bool:
    """هل هذا الطلب له طلبات فرعية"""
    return self.child_orders.exists()

def get_all_child_orders(self):
    """الحصول على جميع الطلبات الفرعية"""
    return self.child_orders.all()

def get_total_amount_with_children(self) -> Decimal:
    """الحصول على المبلغ الإجمالي للطلب الرئيسي مع جميع الطلبات الفرعية"""
    if self.is_parent:
        total = self.total_amount
        for child in self.child_orders.all():
            total += child.total_amount
        return total
    return self.total_amount

def cancel_with_children(self, user, reason: str, notes: str = ''):
    """إلغاء الطلب الرئيسي مع جميع الطلبات الفرعية"""
    # ... implementation
```

---

### 3. ✅ Checkout Endpoint Update

تم تعديل `checkout_from_cart` endpoint لإنشاء ParentOrder:

**قبل:**
- إنشاء طلبات منفصلة لكل مورد
- لا يوجد ربط بين الطلبات

**بعد:**
- إنشاء ParentOrder أولاً
- ربط جميع Child Orders بالـ ParentOrder
- إرجاع `parent_order_id` و `parent_order_number` في الاستجابة

**الكود:**
```python
# إنشاء ParentOrder (طلب رئيسي)
parent_order = Order.objects.create(
    customer=request.auth,
    vendor=None,  # ParentOrder لا يحتوي على vendor مباشر
    order_type='mixed',
    status=OrderStatus.DRAFT,
    is_parent=True,
    ...
)

# إنشاء Child Orders
for vendor_id, order_data in orders_by_vendor.items():
    result = order_service.create_order(
        ...
        parent_order=parent_order,  # ربط بالطلب الرئيسي
    )
```

---

### 4. ✅ OrderService Update

تم تعديل `OrderService.create_order` لدعم `parent_order` parameter:

```python
def create_order(
    self,
    ...
    parent_order=None,  # للربط بالطلب الرئيسي
) -> OrderResult:
    ...
    order = Order.objects.create(
        ...
        parent_order=parent_order,  # ربط بالطلب الرئيسي إن وجد
    )
```

---

## 🎯 الفوائد

### 1. تجربة العميل (UX)
- ✅ **رقم طلب واحد:** العميل يرى `parent_order_number` واحد
- ✅ **فاتورة موحدة:** يمكن إنشاء فاتورة واحدة للـ ParentOrder
- ✅ **تتبع موحد:** تتبع جميع الطلبات من مكان واحد

### 2. الاسترداد (Refunds)
- ✅ **إلغاء موحد:** `cancel_with_children()` يلغي ParentOrder وجميع Child Orders
- ✅ **سهولة الإدارة:** Admin يحتاج لإلغاء طلب واحد فقط

### 3. التقارير
- ✅ **إحصائيات دقيقة:** يمكن حساب المبيعات بناءً على ParentOrder
- ✅ **تتبع أفضل:** ربط واضح بين الطلبات المتعددة

---

## 📝 الخطوات التالية

### 1. Migration
```bash
docker exec diwani_backend python manage.py makemigrations orders --name add_parent_order
docker exec diwani_backend python manage.py migrate orders
```

### 2. API Updates
- [ ] إضافة endpoint لعرض ParentOrder مع Child Orders
- [ ] تحديث `get_order` لعرض Child Orders إذا كان ParentOrder
- [ ] تحديث `cancel_order` لاستخدام `cancel_with_children` إذا كان ParentOrder

### 3. Frontend Updates
- [ ] عرض ParentOrder في قائمة الطلبات
- [ ] عرض Child Orders عند فتح ParentOrder
- [ ] دعم إلغاء ParentOrder (يلغي جميع Child Orders)

---

## ✅ الخلاصة

تم تنفيذ ParentOrder Model بنجاح:
- ✅ Model Fields
- ✅ Helper Methods
- ✅ Checkout Integration
- ✅ Service Support

**الحالة:** جاهز للـ Migration والاختبار

---

**تم التنفيذ:** 2025-12-10



