import React from 'react';
import { ExclamationTriangleIcon, ArrowPathIcon, HomeIcon } from '@heroicons/react/24/outline';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { 
      hasError: false, 
      error: null,
      errorInfo: null,
      errorCount: 0
    };
  }

  static getDerivedStateFromError(error) {
    // Update state so the next render will show the fallback UI
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    // Log error to error reporting service (Sentry, etc.)
    console.error('ErrorBoundary caught an error:', error, errorInfo);
    
    // Update state with error details
    this.setState(prevState => ({
      error,
      errorInfo,
      errorCount: prevState.errorCount + 1
    }));

    // Send to error tracking service if configured
    if (window.Sentry) {
      window.Sentry.captureException(error, {
        contexts: {
          react: {
            componentStack: errorInfo.componentStack
          }
        }
      });
    }

    // Store error in localStorage for debugging
    const errorLog = {
      timestamp: new Date().toISOString(),
      error: error.toString(),
      stack: error.stack,
      componentStack: errorInfo.componentStack,
      userAgent: navigator.userAgent,
      url: window.location.href
    };

    try {
      const existingLogs = JSON.parse(localStorage.getItem('errorLogs') || '[]');
      existingLogs.push(errorLog);
      // Keep only last 10 errors
      if (existingLogs.length > 10) {
        existingLogs.shift();
      }
      localStorage.setItem('errorLogs', JSON.stringify(existingLogs));
    } catch (e) {
      // Ignore localStorage errors
    }
  }

  handleReset = () => {
    this.setState({ 
      hasError: false, 
      error: null, 
      errorInfo: null 
    });
    
    // Clear error logs if too many retries
    if (this.state.errorCount > 3) {
      localStorage.removeItem('errorLogs');
      window.location.href = '/';
    }
  };

  handleGoHome = () => {
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      const isArabic = document.documentElement.lang === 'ar';
      
      // Fallback UI
      return (
        <div className="min-h-screen bg-gradient-to-br from-red-50 to-orange-50 flex items-center justify-center p-4">
          <div className="max-w-2xl w-full">
            <div className="bg-white rounded-2xl shadow-2xl p-8 md:p-12">
              {/* Error Icon */}
              <div className="flex justify-center mb-6">
                <div className="bg-red-100 p-4 rounded-full">
                  <ExclamationTriangleIcon className="h-16 w-16 text-red-600" />
                </div>
              </div>

              {/* Error Message */}
              <h1 className="text-3xl font-bold text-gray-900 text-center mb-4">
                {isArabic ? 'عذراً! حدث خطأ غير متوقع' : 'Oops! Something went wrong'}
              </h1>
              
              <p className="text-gray-600 text-center mb-8">
                {isArabic 
                  ? 'واجهنا مشكلة تقنية. يرجى المحاولة مرة أخرى أو العودة للصفحة الرئيسية.'
                  : 'We encountered a technical issue. Please try again or return to the homepage.'
                }
              </p>

              {/* Error Details (Development only) */}
              {process.env.NODE_ENV === 'development' && this.state.error && (
                <div className="mb-8 p-4 bg-gray-50 rounded-lg border border-gray-200">
                  <h3 className="font-semibold text-sm text-gray-700 mb-2">
                    Error Details (Dev Only):
                  </h3>
                  <pre className="text-xs text-red-600 overflow-auto">
                    {this.state.error.toString()}
                  </pre>
                  {this.state.errorInfo && (
                    <details className="mt-2">
                      <summary className="cursor-pointer text-sm text-gray-600">
                        Component Stack
                      </summary>
                      <pre className="text-xs text-gray-500 overflow-auto mt-2">
                        {this.state.errorInfo.componentStack}
                      </pre>
                    </details>
                  )}
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <button
                  onClick={this.handleReset}
                  className="flex items-center justify-center gap-2 px-6 py-3 bg-amber-500 hover:bg-amber-600 text-white font-medium rounded-xl transition-colors"
                >
                  <ArrowPathIcon className="h-5 w-5" />
                  {isArabic ? 'حاول مرة أخرى' : 'Try Again'}
                </button>
                
                <button
                  onClick={this.handleGoHome}
                  className="flex items-center justify-center gap-2 px-6 py-3 bg-gray-200 hover:bg-gray-300 text-gray-800 font-medium rounded-xl transition-colors"
                >
                  <HomeIcon className="h-5 w-5" />
                  {isArabic ? 'الصفحة الرئيسية' : 'Go Home'}
                </button>
              </div>

              {/* Contact Support */}
              <div className="mt-8 pt-6 border-t border-gray-200">
                <p className="text-sm text-gray-500 text-center">
                  {isArabic 
                    ? 'إذا استمرت المشكلة، يرجى التواصل مع الدعم الفني:'
                    : 'If the problem persists, please contact support:'
                  }
                  <a 
                    href="mailto:support@diwanico.com" 
                    className="text-amber-600 hover:text-amber-700 font-medium ml-1"
                  >
                    support@diwanico.com
                  </a>
                </p>
                
                {/* Error ID for support */}
                {this.state.error && (
                  <p className="text-xs text-gray-400 text-center mt-2">
                    Error ID: {btoa(this.state.error.toString()).substring(0, 10)}
                  </p>
                )}
              </div>
            </div>

            {/* Retry count warning */}
            {this.state.errorCount > 2 && (
              <div className="mt-4 p-4 bg-yellow-100 border border-yellow-300 rounded-xl">
                <p className="text-sm text-yellow-800 text-center">
                  {isArabic 
                    ? '⚠️ حدثت أخطاء متكررة. قد تحتاج لتحديث الصفحة أو مسح ذاكرة التخزين المؤقت.'
                    : '⚠️ Multiple errors detected. You may need to refresh the page or clear your cache.'
                  }
                </p>
              </div>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// Wrap component with Error Boundary HOC
export const withErrorBoundary = (Component, fallback) => {
  return function WithErrorBoundaryComponent(props) {
    return (
      <ErrorBoundary fallback={fallback}>
        <Component {...props} />
      </ErrorBoundary>
    );
  };
};

export default ErrorBoundary;