#!/usr/bin/env python
"""
Script to run Django tests and save results
"""
import os
import sys
import django

# Setup Django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings.test')
django.setup()

from django.test.utils import get_runner
from django.conf import settings

def run_tests():
    """Run all tests and return results"""
    TestRunner = get_runner(settings)
    test_runner = TestRunner(verbosity=2, interactive=False, keepdb=False)
    
    # Run tests
    failures = test_runner.run_tests(['tests'])
    
    # Return exit code
    return 0 if failures == 0 else 1

if __name__ == '__main__':
    sys.exit(run_tests())


