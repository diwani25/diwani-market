#!/usr/bin/env python
"""Run single test to see detailed error"""
import sys
import os
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings.test')

import django
django.setup()

from django.test.utils import get_runner
from django.conf import settings

TestRunner = get_runner(settings)
test_runner = TestRunner(verbosity=3, interactive=False, keepdb=False, failfast=False)

# Run just one test file
failures = test_runner.run_tests(['tests.test_users'])

print(f"\n{'='*60}")
print(f"Failures: {failures}")
sys.exit(0 if failures == 0 else 1)


