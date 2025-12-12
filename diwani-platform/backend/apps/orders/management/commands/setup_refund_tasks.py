"""
Django Management Command لإعداد مهام Celery Beat للاستردادات
==============================================================

استخدام:
    python manage.py setup_refund_tasks
"""

from django.core.management.base import BaseCommand
from django.utils import timezone
from django_celery_beat.models import PeriodicTask, IntervalSchedule


class Command(BaseCommand):
    help = 'Setup Celery Beat tasks for refund system (Auto-approval)'

    def handle(self, *args, **options):
        self.stdout.write('Setting up Celery Beat tasks for refund system...')
        
        # إنشاء جدولة كل 6 ساعات
        schedule, created = IntervalSchedule.objects.get_or_create(
            every=6,
            period=IntervalSchedule.HOURS,
        )
        
        if created:
            self.stdout.write(
                self.style.SUCCESS(f'✅ Created interval schedule: every {schedule.every} {schedule.period}')
            )
        else:
            self.stdout.write(
                self.style.WARNING(f'ℹ️ Interval schedule already exists: every {schedule.every} {schedule.period}')
            )

        # إنشاء المهمة المجدولة: Auto-approve Expired Refunds
        task, created = PeriodicTask.objects.get_or_create(
            name='Auto-approve Expired Refunds',
            defaults={
                'task': 'orders.auto_approve_expired_refunds',
                'interval': schedule,
                'enabled': True,
                'start_time': timezone.now(),
                'description': 'موافقة تلقائية على الاستردادات المنتهية الصلاحية (كل 6 ساعات)',
            }
        )

        if created:
            self.stdout.write(
                self.style.SUCCESS('✅ Auto-approval task created successfully')
            )
            self.stdout.write(f'   Task: {task.task}')
            self.stdout.write(f'   Schedule: Every {schedule.every} {schedule.period}')
            self.stdout.write(f'   Enabled: {task.enabled}')
        else:
            # تحديث المهمة إذا كانت موجودة
            task.task = 'orders.auto_approve_expired_refunds'
            task.interval = schedule
            task.enabled = True
            task.description = 'موافقة تلقائية على الاستردادات المنتهية الصلاحية (كل 6 ساعات)'
            task.save()
            self.stdout.write(
                self.style.WARNING('ℹ️ Auto-approval task already exists - updated')
            )

        # إنشاء جدولة أسبوعية لتنظيف السجلات القديمة (اختياري)
        # ملاحظة: django-celery-beat لا يدعم WEEKS مباشرة، نستخدم DAYS مع 7 أيام
        weekly_schedule, created = IntervalSchedule.objects.get_or_create(
            every=7,
            period=IntervalSchedule.DAYS,
        )

        cleanup_task, created = PeriodicTask.objects.get_or_create(
            name='Cleanup Old Refund Records',
            defaults={
                'task': 'orders.cleanup_old_refund_records',
                'interval': weekly_schedule,
                'enabled': True,
                'start_time': timezone.now(),
                'description': 'تنظيف سجلات الاسترداد القديمة (أسبوعياً)',
                'kwargs': '{"days": 90}',  # حذف السجلات الأقدم من 90 يوم
            }
        )

        if created:
            self.stdout.write(
                self.style.SUCCESS('✅ Cleanup task created successfully')
            )
        else:
            self.stdout.write(
                self.style.WARNING('ℹ️ Cleanup task already exists')
            )

        self.stdout.write('')
        self.stdout.write(
            self.style.SUCCESS('✅ All refund tasks setup completed!')
        )
        self.stdout.write('')
        self.stdout.write('⚠️ IMPORTANT: Make sure Celery Beat is running!')
        self.stdout.write('   Command: celery -A config.celery beat --loglevel=info')

