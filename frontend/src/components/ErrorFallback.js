import React from 'react';
import { 
  ExclamationTriangleIcon, 
  ArrowPathIcon,
  HomeIcon,
  WifiIcon,
  ServerIcon,
  ClockIcon 
} from '@heroicons/react/24/outline';
import { useTranslation } from 'react-i18next';

// Error Type Detection
const getErrorType = (error) => {
  if (!navigator.onLine) {
    return 'offline';
  }
  if (error?.response?.status === 500) {
    return 'server';
  }
  if (error?.response?.status === 404) {
    return 'notfound';
  }
  if (error?.code === 'ECONNABORTED' || error?.message?.includes('timeout')) {
    return 'timeout';
  }
  if (error?.response?.status === 403) {
    return 'permission';
  }
  return 'generic';
};

// Component Error Fallbacks
export const CategoryErrorFallback = ({ error, retry }) => {
  const { t } = useTranslation();
  
  return (
    <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-6 text-center">
      <ExclamationTriangleIcon className="h-12 w-12 text-yellow-600 mx-auto mb-3" />
      <h3 className="text-lg font-semibold text-gray-900 mb-2">
        {t('errors.categoriesLoadFailed')}
      </h3>
      <p className="text-sm text-gray-600 mb-4">
        {t('errors.tryAgainLater')}
      </p>
      <button
        onClick={retry}
        className="inline-flex items-center gap-2 px-4 py-2 bg-yellow-600 hover:bg-yellow-700 text-white rounded-lg transition-colors"
      >
        <ArrowPathIcon className="h-4 w-4" />
        {t('common.retry')}
      </button>
    </div>
  );
};

export const ProductsErrorFallback = ({ error, retry }) => {
  const { t } = useTranslation();
  const errorType = getErrorType(error);

  return (
    <div className="bg-red-50 border border-red-200 rounded-xl p-8">
      <div className="flex items-start gap-4">
        <div className="flex-shrink-0">
          {errorType === 'offline' && <WifiIcon className="h-8 w-8 text-red-600" />}
          {errorType === 'server' && <ServerIcon className="h-8 w-8 text-red-600" />}
          {errorType === 'timeout' && <ClockIcon className="h-8 w-8 text-red-600" />}
          {errorType === 'generic' && <ExclamationTriangleIcon className="h-8 w-8 text-red-600" />}
        </div>
        <div className="flex-1">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">
            {errorType === 'offline' && t('errors.offlineTitle')}
            {errorType === 'server' && t('errors.serverErrorTitle')}
            {errorType === 'timeout' && t('errors.timeoutTitle')}
            {errorType === 'generic' && t('errors.productsLoadFailed')}
          </h3>
          <p className="text-sm text-gray-600 mb-4">
            {errorType === 'offline' && t('errors.offlineMessage')}
            {errorType === 'server' && t('errors.serverErrorMessage')}
            {errorType === 'timeout' && t('errors.timeoutMessage')}
            {errorType === 'generic' && t('errors.genericMessage')}
          </p>
          <div className="flex gap-3">
            <button
              onClick={retry}
              className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors"
            >
              <ArrowPathIcon className="h-4 w-4" />
              {t('common.retry')}
            </button>
            <button
              onClick={() => window.location.href = '/'}
              className="inline-flex items-center gap-2 px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-800 rounded-lg transition-colors"
            >
              <HomeIcon className="h-4 w-4" />
              {t('common.home')}
            </button>
          </div>
        </div>
      </div>
      
      {/* Error Details for Development */}
      {process.env.NODE_ENV === 'development' && error && (
        <details className="mt-6 p-4 bg-gray-50 rounded-lg">
          <summary className="cursor-pointer text-sm font-medium text-gray-700">
            Error Details
          </summary>
          <pre className="mt-2 text-xs text-red-600 overflow-auto">
            {JSON.stringify(error, null, 2)}
          </pre>
        </details>
      )}
    </div>
  );
};

// Generic Section Error
export const SectionErrorBoundary = ({ children, fallback, sectionName }) => {
  const [hasError, setHasError] = React.useState(false);
  const [error, setError] = React.useState(null);
  const { t } = useTranslation();

  React.useEffect(() => {
    const handleError = (error) => {
      if (error.detail?.sectionName === sectionName) {
        setHasError(true);
        setError(error.detail);
        
        // Log to monitoring
        if (window.Sentry) {
          window.Sentry.captureException(error, {
            tags: {
              section: sectionName,
              page: 'HomePage',
            },
          });
        }
      }
    };

    window.addEventListener('error', handleError);
    return () => window.removeEventListener('error', handleError);
  }, [sectionName]);

  if (hasError) {
    if (fallback) {
      return fallback({ error, retry: () => setHasError(false) });
    }

    // Default fallback
    return (
      <div className="bg-gray-50 rounded-xl p-6 text-center">
        <ExclamationTriangleIcon className="h-10 w-10 text-gray-400 mx-auto mb-3" />
        <p className="text-sm text-gray-600">
          {t('errors.sectionUnavailable', { section: sectionName })}
        </p>
      </div>
    );
  }

  return children;
};

// Network Error Handler
export const NetworkErrorHandler = ({ children }) => {
  const [isOnline, setIsOnline] = React.useState(navigator.onLine);
  const { t } = useTranslation();

  React.useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (!isOnline) {
    return (
      <div className="fixed bottom-4 right-4 left-4 md:left-auto md:w-96 z-50">
        <div className="bg-red-600 text-white p-4 rounded-lg shadow-lg flex items-center gap-3">
          <WifiIcon className="h-6 w-6 flex-shrink-0" />
          <div className="flex-1">
            <p className="font-medium">{t('errors.offlineNotice')}</p>
            <p className="text-sm opacity-90">{t('errors.checkConnection')}</p>
          </div>
        </div>
      </div>
    );
  }

  return children;
};

// Error Logger
export const logError = (error, context = {}) => {
  const errorInfo = {
    message: error.message || 'Unknown error',
    stack: error.stack,
    timestamp: new Date().toISOString(),
    url: window.location.href,
    userAgent: navigator.userAgent,
    ...context,
  };

  // Console log in development
  if (process.env.NODE_ENV === 'development') {
    console.error('Application Error:', errorInfo);
  }

  // Send to monitoring service
  if (window.Sentry) {
    window.Sentry.captureException(error, {
      extra: errorInfo,
    });
  }

  // Store in localStorage for debugging
  try {
    const errorLogs = JSON.parse(localStorage.getItem('errorLogs') || '[]');
    errorLogs.push(errorInfo);
    
    // Keep only last 20 errors
    if (errorLogs.length > 20) {
      errorLogs.shift();
    }
    
    localStorage.setItem('errorLogs', JSON.stringify(errorLogs));
  } catch (e) {
    // Ignore localStorage errors
  }

  // Send to backend error tracking endpoint
  if (process.env.REACT_APP_ERROR_TRACKING_ENDPOINT) {
    fetch(process.env.REACT_APP_ERROR_TRACKING_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(errorInfo),
    }).catch(() => {
      // Silently fail error reporting
    });
  }
};

export default {
  CategoryErrorFallback,
  ProductsErrorFallback,
  SectionErrorBoundary,
  NetworkErrorHandler,
  logError,
};