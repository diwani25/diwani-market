import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

import arTranslations from './locales/ar.json';
import enTranslations from './locales/en.json';

// تأكد من وجود ملفات الترجمة
const loadResources = async () => {
  try {
    return {
      ar: { translation: arTranslations },
      en: { translation: enTranslations }
    };
  } catch (error) {
    console.error('Failed to load translation files:', error);
    // إرجاع ترجمات افتراضية في حالة الفشل
    return {
      ar: { translation: {} },
      en: { translation: {} }
    };
  }
};

// دالة مساعدة للحصول على الاتجاه
export const getDir = (lng) => 
  (lng || i18n.language || 'ar').toLowerCase().startsWith('ar') ? 'rtl' : 'ltr';

// دالة لتعيين اتجاه النص
const setDocumentDirection = (lng) => {
  const lang = lng || i18n.language || 'ar';
  const dir = getDir(lang);
  
  document.documentElement.dir = dir;
  document.documentElement.lang = lang;
  
  // إضافة class للتحكم في الأنماط
  document.documentElement.classList.remove('rtl', 'ltr');
  document.documentElement.classList.add(dir);
};

// تهيئة i18next
const initI18n = async () => {
  const resources = await loadResources();

  await i18n
    .use(LanguageDetector)
    .use(initReactI18next)
    .init({
      resources,
      fallbackLng: 'ar',
      supportedLngs: ['ar', 'en'],
      debug: process.env.NODE_ENV === 'development',
      interpolation: {
        escapeValue: false, // React يقوم بالتهريب تلقائياً
      },
      detection: {
        order: ['localStorage', 'cookie', 'navigator', 'htmlTag'],
        caches: ['localStorage', 'cookie'],
        lookupCookie: 'i18next',
        lookupLocalStorage: 'i18nextLng',
        htmlTag: document.documentElement,
      },
      // إعدادات React
      react: {
        useSuspense: false,
        bindI18n: 'languageChanged loaded',
        bindI18nStore: 'added removed',
      },
      // إعدادات أداء
      load: 'languageOnly', // تحميل اللغة فقط (ar بدلاً من ar-SA)
      cleanCode: true,
      // إعدادات التحسين
      saveMissing: process.env.NODE_ENV === 'development',
      missingKeyHandler: process.env.NODE_ENV === 'development' 
        ? (lng, ns, key) => {
            console.warn(`Missing translation: ${lng}.${ns}.${key}`);
          }
        : undefined,
    });
};

// تهيئة وانتظار اكتمال الإعداد
initI18n().then(() => {
  // تعيين الاتجاه الابتدائي
  const initialLang = i18n.resolvedLanguage || i18n.language || 'ar';
  setDocumentDirection(initialLang);
  
  // الاستماع لتغييرات اللغة
  i18n.on('languageChanged', (lng) => {
    setDocumentDirection(lng);
    
    // إضافة حدث مخصص لتغيير اللغة
    window.dispatchEvent(new CustomEvent('languageChange', {
      detail: { language: lng, direction: getDir(lng) }
    }));
  });
}).catch((error) => {
  console.error('Failed to initialize i18n:', error);
});

// دالة مساعدة لتبديل اللغة
export const changeLanguage = (lng) => {
  const supportedLngs = ['ar', 'en'];
  if (supportedLngs.includes(lng)) {
    return i18n.changeLanguage(lng);
  }
  return Promise.reject(new Error(`Language ${lng} is not supported`));
};

export default i18n;