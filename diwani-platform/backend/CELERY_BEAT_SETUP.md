# دليل إعداد Celery Beat Schedule - Auto-approval Task
## ⚠️ **إلزامي قبل الإطلاق**

---

## 🎯 **الهدف**

إعداد المهام المجدولة (Scheduled Tasks) لضمان عمل الموافقة التلقائية على الاستردادات المنتهية الصلاحية.

---

## 📋 **المهام المطلوبة**

### 1. Auto-approve Expired Refunds
**المهمة**: `orders.auto_approve_expired_refunds`  
**الجدولة**: كل 6 ساعات  
**الأولوية**: 🔴 **إلزامي**

**السيناريو بدون هذه المهمة**:
- عميل طلب إرجاع مال
- المورد "طنش" الرسالة ولم يرد
- الطلب سيبقى معلقاً للأبد
- العميل سيغضب ويتصل بك

**السيناريو مع هذه المهمة**:
- النظام (الشرطي الآلي) سيدخل بعد 7 أيام
- يقول: "انتهت المهلة، تمت الموافقة إجبارياً"
- ورجع المال للعميل تلقائياً

---

## 🔧 **طريقة الإعداد**

### الطريقة 1: عبر Django Admin (مُوصى بها)

1. **تسجيل الدخول إلى Django Admin**:
   ```
   http://your-domain/admin/
   ```

2. **الانتقال إلى Periodic Tasks**:
   - اذهب إلى: `Django Celery Beat` → `Periodic tasks`
   - اضغط على `Add periodic task`

3. **إدخال البيانات**:
   ```
   Name: Auto-approve Expired Refunds
   Task: orders.auto_approve_expired_refunds
   Enabled: ✓ (مفعل)
   
   Interval Schedule:
   - Every: 6
   - Period: Hours
   
   Arguments: (اتركه فارغ)
   Keyword arguments: (اتركه فارغ)
   ```

4. **حفظ المهمة**

---

### الطريقة 2: عبر Python Script

```python
# scripts/setup_celery_beat.py
from django_celery_beat.models import PeriodicTask, IntervalSchedule
from django.utils import timezone

# إنشاء جدولة كل 6 ساعات
schedule, created = IntervalSchedule.objects.get_or_create(
    every=6,
    period=IntervalSchedule.HOURS,
)

# إنشاء المهمة المجدولة
task, created = PeriodicTask.objects.get_or_create(
    name='Auto-approve Expired Refunds',
    defaults={
        'task': 'orders.auto_approve_expired_refunds',
        'interval': schedule,
        'enabled': True,
        'start_time': timezone.now(),
    }
)

if created:
    print("✅ Auto-approval task created successfully")
else:
    print("ℹ️ Auto-approval task already exists")
```

**تشغيل السكريبت**:
```bash
docker exec diwani_backend python manage.py shell < scripts/setup_celery_beat.py
```

---

### الطريقة 3: عبر Django Management Command

```python
# apps/orders/management/commands/setup_refund_tasks.py
from django.core.management.base import BaseCommand
from django_celery_beat.models import PeriodicTask, IntervalSchedule
from django.utils import timezone


class Command(BaseCommand):
    help = 'Setup Celery Beat tasks for refund system'

    def handle(self, *args, **options):
        # إنشاء جدولة كل 6 ساعات
        schedule, created = IntervalSchedule.objects.get_or_create(
            every=6,
            period=IntervalSchedule.HOURS,
        )

        # إنشاء المهمة المجدولة
        task, created = PeriodicTask.objects.get_or_create(
            name='Auto-approve Expired Refunds',
            defaults={
                'task': 'orders.auto_approve_expired_refunds',
                'interval': schedule,
                'enabled': True,
                'start_time': timezone.now(),
            }
        )

        if created:
            self.stdout.write(
                self.style.SUCCESS('✅ Auto-approval task created successfully')
            )
        else:
            self.stdout.write(
                self.style.WARNING('ℹ️ Auto-approval task already exists')
            )
```

**تشغيل الأمر**:
```bash
docker exec diwani_backend python manage.py setup_refund_tasks
```

---

## ✅ **التحقق من الإعداد**

### 1. التحقق من المهمة في Django Admin
- اذهب إلى: `Django Celery Beat` → `Periodic tasks`
- تأكد من وجود المهمة: "Auto-approve Expired Refunds"
- تأكد من أن `Enabled` = ✓

### 2. التحقق من تشغيل Celery Beat
```bash
# التحقق من عملية Celery Beat
docker exec diwani_backend celery -A config.celery beat --loglevel=info
```

### 3. اختبار المهمة يدوياً
```bash
# تشغيل المهمة يدوياً للاختبار
docker exec diwani_backend python manage.py shell -c "
from apps.orders.tasks import auto_approve_expired_refunds
result = auto_approve_expired_refunds()
print(result)
"
```

---

## 🚨 **مهم جداً: تشغيل Celery Beat**

### في Docker Compose

تأكد من وجود service لـ Celery Beat في `docker-compose.yml`:

```yaml
services:
  celery_beat:
    build: ./backend
    command: celery -A config.celery beat --loglevel=info
    volumes:
      - ./backend:/app
    depends_on:
      - db
      - redis
    environment:
      - CELERY_BROKER_URL=redis://redis:6379/1
      - DJANGO_SETTINGS_MODULE=config.settings.local
```

### في Production

تأكد من تشغيل Celery Beat كخدمة منفصلة:

```bash
# Systemd service
/etc/systemd/system/celery-beat.service
```

---

## 📊 **مراقبة المهام**

### 1. Flower (Celery Monitoring)
```bash
# تشغيل Flower
docker exec diwani_backend celery -A config.celery flower
# الوصول: http://localhost:5555
```

### 2. Django Admin
- `Django Celery Beat` → `Periodic tasks` - المهام المجدولة
- `Django Celery Results` → `Task results` - نتائج المهام

### 3. Logs
```bash
# مراقبة logs
docker logs -f diwani_backend | grep "auto_approve_expired_refunds"
```

---

## ⚠️ **ملاحظات مهمة**

1. **Celery Beat يجب أن يعمل دائماً**: بدون Celery Beat، المهام المجدولة لن تعمل
2. **مهمة واحدة فقط**: لا تقم بإنشاء المهمة مرتين
3. **التحقق الدوري**: تحقق من logs كل أسبوع للتأكد من عمل المهمة
4. **Backup**: احتفظ بنسخة من إعدادات Periodic Tasks

---

## 🎯 **الخلاصة**

✅ **Auto-approval Task إلزامي وليس اختياري**  
✅ **يجب إضافته إلى Celery Beat Schedule قبل الإطلاق**  
✅ **يجب التأكد من تشغيل Celery Beat كخدمة منفصلة**

**بدون هذه المهمة**: النظام سيفشل في معالجة الاستردادات المعلقة  
**مع هذه المهمة**: النظام يعمل بشكل تلقائي ومستقل

---

**تم إنشاء**: 2025-12-11  
**الأولوية**: 🔴 **إلزامي قبل الإطلاق**

