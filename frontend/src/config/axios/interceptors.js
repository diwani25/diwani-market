/**
 * Axios Interceptors - منصة ديواني
 * ===================================
 * 
 * معالجة مركزية لجميع طلبات HTTP:
 * - تجديد التوكن التلقائي (Silent Refresh)
 * - إعادة المحاولة الذكية (Exponential Backoff)
 * - معالجة الأخطاء المركزية
 * - Logging للطلبات
 */

import axios from 'axios';
import { toast } from '../../hooks/use-toast';

// =============================================
// Configuration
// =============================================

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || 'http://localhost:8000';

// Ensure we don't double-append /api/v1 if it's already in the ENV variable
// Also remove trailing/leading slashes for safety
const normalizeUrl = (url) => url.replace(/\/$/, '');
const baseUrl = normalizeUrl(BACKEND_URL);
const endpoint = '/api/v1';

const API = baseUrl.endsWith(endpoint)
  ? baseUrl
  : `${baseUrl}${endpoint}`;

// Configure axios defaults
axios.defaults.baseURL = API;

const MAX_RETRY_ATTEMPTS = 3;
const RETRY_DELAY_BASE = 1000; // 1 second
const TOKEN_REFRESH_BUFFER = 60; // seconds before expiry

// =============================================
// Request Interceptor
// =============================================

axios.interceptors.request.use(
  (config) => {
    // إضافة التوكن من localStorage
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // إضافة timestamp للطلبات
    config.metadata = { startTime: new Date() };

    // Logging (في وضع التطوير فقط)
    if (process.env.NODE_ENV === 'development') {
      console.log(`[API Request] ${config.method?.toUpperCase()} ${config.url}`, {
        params: config.params,
        data: config.data,
      });
    }

    return config;
  },
  (error) => {
    console.error('[API Request Error]', error);
    return Promise.reject(error);
  }
);

// =============================================
// Response Interceptor
// =============================================

axios.interceptors.response.use(
  (response) => {
    // Logging (في وضع التطوير فقط)
    if (process.env.NODE_ENV === 'development') {
      const duration = new Date() - response.config.metadata?.startTime;
      console.log(
        `[API Response] ${response.config.method?.toUpperCase()} ${response.config.url} - ${response.status} (${duration}ms)`
      );
    }

    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    // =============================================
    // معالجة 401 (Unauthorized) - تجديد التوكن
    // =============================================
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        // محاولة تجديد التوكن
        const refreshToken = localStorage.getItem('refresh_token');
        if (!refreshToken) {
          // لا يوجد refresh token - تسجيل خروج
          handleLogout();
          return Promise.reject(error);
        }

        const response = await axios.post('/users/auth/refresh', {
          refresh_token: refreshToken,
        });

        const { access_token, refresh_token: newRefreshToken } = response.data;

        // حفظ التوكنات الجديدة
        localStorage.setItem('token', access_token);
        if (newRefreshToken) {
          localStorage.setItem('refresh_token', newRefreshToken);
        }

        // تحديث header للطلب الأصلي
        originalRequest.headers.Authorization = `Bearer ${access_token}`;

        // إعادة الطلب الأصلي
        return axios(originalRequest);
      } catch (refreshError) {
        // فشل تجديد التوكن - تسجيل خروج
        console.error('[Token Refresh Failed]', refreshError);
        handleLogout();
        return Promise.reject(refreshError);
      }
    }

    // =============================================
    // معالجة 429 (Too Many Requests) - Rate Limiting
    // =============================================
    if (error.response?.status === 429) {
      const retryAfter = error.response.headers['retry-after'] || 1;
      await delay(retryAfter * 1000);

      if (!originalRequest._retry) {
        originalRequest._retry = true;
        return axios(originalRequest);
      }
    }

    // =============================================
    // معالجة 5xx (Server Errors) - إعادة المحاولة
    // =============================================
    if (
      error.response?.status >= 500 &&
      error.response?.status < 600 &&
      !originalRequest._retry
    ) {
      const retryCount = originalRequest._retryCount || 0;

      if (retryCount < MAX_RETRY_ATTEMPTS) {
        originalRequest._retry = true;
        originalRequest._retryCount = retryCount + 1;

        // Exponential Backoff
        const delayMs = RETRY_DELAY_BASE * Math.pow(2, retryCount);
        await delay(delayMs);

        console.log(`[Retry] Attempt ${retryCount + 1}/${MAX_RETRY_ATTEMPTS} for ${originalRequest.url}`);
        return axios(originalRequest);
      }
    }

    // =============================================
    // معالجة Network Errors - إعادة المحاولة
    // =============================================
    if (!error.response && !originalRequest._retry) {
      const retryCount = originalRequest._retryCount || 0;

      if (retryCount < MAX_RETRY_ATTEMPTS) {
        originalRequest._retry = true;
        originalRequest._retryCount = retryCount + 1;

        // Exponential Backoff
        const delayMs = RETRY_DELAY_BASE * Math.pow(2, retryCount);
        await delay(delayMs);

        console.log(`[Network Retry] Attempt ${retryCount + 1}/${MAX_RETRY_ATTEMPTS} for ${originalRequest.url}`);
        return axios(originalRequest);
      }
    }

    // =============================================
    // معالجة الأخطاء الأخرى
    // =============================================
    console.error('[API Error]', {
      url: originalRequest.url,
      method: originalRequest.method,
      status: error.response?.status,
      message: error.response?.data?.detail || error.message,
    });

    // Toast notifications للمستخدم
    const status = error.response?.status;
    if (status === 404) {
      toast({
        title: 'غير موجود',
        description: 'الصفحة أو البيانات المطلوبة غير موجودة',
        variant: 'destructive',
      });
    } else if (status >= 500) {
      toast({
        title: 'خطأ في الخادم',
        description: 'حدث خطأ فني، يرجى المحاولة لاحقاً',
        variant: 'destructive',
      });
    } else if (!error.response) {
      toast({
        title: 'فشل الاتصال',
        description: 'تحقق من اتصالك بالإنترنت',
        variant: 'destructive',
      });
    }

    return Promise.reject(error);
  }
);

// =============================================
// Helper Functions
// =============================================

/**
 * تأخير (Delay)
 */
function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * تسجيل الخروج
 */
function handleLogout() {
  // مسح التوكنات
  localStorage.removeItem('token');
  localStorage.removeItem('refresh_token');
  localStorage.removeItem('user');

  // إعادة التوجيه لصفحة تسجيل الدخول
  if (window.location.pathname !== '/login') {
    window.location.href = '/login?expired=true';
  }
}

/**
 * التحقق من انتهاء صلاحية التوكن
 */
export function isTokenExpiringSoon() {
  const token = localStorage.getItem('token');
  if (!token) return true;

  try {
    // فك تشفير JWT (بدون التحقق من التوقيع)
    const payload = JSON.parse(atob(token.split('.')[1]));
    const expiry = payload.exp * 1000; // تحويل إلى milliseconds
    const now = Date.now();
    const buffer = TOKEN_REFRESH_BUFFER * 1000;

    return expiry - now < buffer;
  } catch (error) {
    console.error('[Token Parse Error]', error);
    return true;
  }
}

/**
 * تجديد التوكن الاستباقي (Proactive Refresh)
 */
export async function refreshTokenIfNeeded() {
  if (isTokenExpiringSoon()) {
    const refreshToken = localStorage.getItem('refresh_token');
    if (!refreshToken) {
      handleLogout();
      return false;
    }

    try {
      const response = await axios.post('/users/auth/refresh', {
        refresh_token: refreshToken,
      });

      const { access_token, refresh_token: newRefreshToken } = response.data;
      localStorage.setItem('token', access_token);
      if (newRefreshToken) {
        localStorage.setItem('refresh_token', newRefreshToken);
      }

      return true;
    } catch (error) {
      console.error('[Proactive Token Refresh Failed]', error);
      handleLogout();
      return false;
    }
  }

  return true;
}

// =============================================
// Export
// =============================================

export default axios;


