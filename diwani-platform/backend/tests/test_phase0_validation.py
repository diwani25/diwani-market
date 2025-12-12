"""
اختبارات التحقق من المرحلة 0
=============================

اختبارات للتحقق من:
1. بيئة الاختبار تستخدم PostgreSQL
2. PostGIS يعمل بشكل صحيح
3. الإعدادات صحيحة
"""

import os
import pytest
from django.conf import settings
from django.contrib.gis.geos import Point
from django.db import connection


@pytest.mark.django_db
class TestPhase0Validation:
    """اختبارات التحقق من المرحلة 0"""

    def test_database_engine_is_postgresql(self):
        """التحقق من أن قاعدة البيانات هي PostgreSQL"""
        engine = settings.DATABASES['default']['ENGINE']
        assert 'postgis' in engine or 'postgresql' in engine, \
            f"Expected PostgreSQL/PostGIS, got {engine}"

    def test_database_connection(self):
        """التحقق من الاتصال بقاعدة البيانات"""
        with connection.cursor() as cursor:
            cursor.execute("SELECT version();")
            version = cursor.fetchone()[0]
            assert 'PostgreSQL' in version, f"Not PostgreSQL: {version}"

    def test_postgis_extension(self):
        """التحقق من أن PostGIS مثبت ويعمل"""
        with connection.cursor() as cursor:
            cursor.execute("SELECT PostGIS_version();")
            version = cursor.fetchone()[0]
            assert version is not None, "PostGIS not installed"

    def test_geos_point_creation(self):
        """التحقق من إنشاء نقاط جغرافية"""
        point = Point(46.6753, 24.7136, srid=4326)
        assert point.x == 46.6753
        assert point.y == 24.7136
        assert point.srid == 4326

    def test_database_name(self):
        """التحقق من اسم قاعدة البيانات"""
        db_name = settings.DATABASES['default']['NAME']
        # يجب أن يكون test_diwani_db أو diwani_db
        assert 'diwani' in db_name.lower(), f"Unexpected database name: {db_name}"

    def test_database_host(self):
        """التحقق من host قاعدة البيانات"""
        host = settings.DATABASES['default']['HOST']
        # يجب أن يكون localhost أو db (Docker service name)
        assert host in ['localhost', 'db', '127.0.0.1'], f"Unexpected host: {host}"


