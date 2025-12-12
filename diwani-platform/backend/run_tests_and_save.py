#!/usr/bin/env python
"""Run tests and save output to file"""
import sys
import os
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings.test')

import django
django.setup()

from io import StringIO
from django.test.utils import get_runner
from django.conf import settings

# Capture output
old_stdout = sys.stdout
sys.stdout = mystdout = StringIO()

try:
    TestRunner = get_runner(settings)
    test_runner = TestRunner(verbosity=3, interactive=False, keepdb=False, failfast=False)
    failures = test_runner.run_tests(['tests'])
    
    output = mystdout.getvalue()
    
    # Write to file
    with open('/app/test_results.txt', 'w', encoding='utf-8') as f:
        f.write(output)
        f.write(f"\n\n{'='*60}\n")
        f.write(f"Total failures: {failures}\n")
        f.write(f"Exit code: {0 if failures == 0 else 1}\n")
    
    # Also print to stdout
    print(output)
    print(f"\n{'='*60}")
    print(f"Total failures: {failures}")
    
    sys.exit(0 if failures == 0 else 1)
finally:
    sys.stdout = old_stdout

