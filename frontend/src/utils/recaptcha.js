/**
 * Google reCAPTCHA v3 Utility
 * ============================
 * أداة تنفيذ reCAPTCHA v3 في Frontend
 */

const RECAPTCHA_SITE_KEY = process.env.REACT_APP_CAPTCHA_SITE_KEY || '6Ld2JTwsAAAAAJmJfw0hFlsKBoEuezPFGBXeUm3S';

/**
 * تنفيذ reCAPTCHA v3 والحصول على token
 * @param {string} action - اسم الإجراء (مثل 'register', 'login')
 * @returns {Promise<string|null>} - reCAPTCHA token أو null في حالة الفشل
 */
export const executeRecaptcha = async (action = 'submit') => {
  // التحقق من وجود grecaptcha
  if (typeof window === 'undefined' || !window.grecaptcha) {
    console.warn('reCAPTCHA not loaded');
    return null;
  }

  try {
    const token = await window.grecaptcha.execute(RECAPTCHA_SITE_KEY, { action });
    return token;
  } catch (error) {
    console.error('reCAPTCHA execution error:', error);
    return null;
  }
};

/**
 * التحقق من تحميل reCAPTCHA
 * @returns {Promise<boolean>}
 */
export const isRecaptchaLoaded = () => {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') {
      resolve(false);
      return;
    }

    // إذا كان grecaptcha موجود بالفعل
    if (window.grecaptcha && window.grecaptcha.ready) {
      resolve(true);
      return;
    }

    // انتظار تحميل reCAPTCHA
    let attempts = 0;
    const maxAttempts = 50; // 5 ثواني (50 * 100ms)

    const checkInterval = setInterval(() => {
      attempts++;
      
      if (window.grecaptcha && window.grecaptcha.ready) {
        clearInterval(checkInterval);
        resolve(true);
      } else if (attempts >= maxAttempts) {
        clearInterval(checkInterval);
        console.warn('reCAPTCHA failed to load after timeout');
        resolve(false);
      }
    }, 100);
  });
};

/**
 * تنفيذ reCAPTCHA مع انتظار التحميل
 * @param {string} action - اسم الإجراء
 * @returns {Promise<string|null>}
 */
export const executeRecaptchaSafe = async (action = 'submit') => {
  const loaded = await isRecaptchaLoaded();
  if (!loaded) {
    console.warn('reCAPTCHA not loaded, skipping verification');
    return null;
  }
  return executeRecaptcha(action);
};

export default {
  executeRecaptcha,
  executeRecaptchaSafe,
  isRecaptchaLoaded,
};
