import React from 'react';
import { useTranslation } from 'react-i18next';
import { GlobeAltIcon } from '@heroicons/react/24/outline';

const LanguageSwitcher = ({ className = '' }) => {
  const { i18n, t } = useTranslation();

  const toggleLanguage = () => {
    const newLang = i18n.language === 'ar' ? 'en' : 'ar';
    i18n.changeLanguage(newLang);
    
    // تغيير اتجاه الصفحة
    document.documentElement.dir = newLang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = newLang;
  };

  const currentLang = i18n.language === 'ar' ? 'العربية' : 'English';
  const otherLang = i18n.language === 'ar' ? 'English' : 'العربية';

  return (
    <button
      onClick={toggleLanguage}
      className={`flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors duration-200 ${className}`}
      title={t('common.language')}
    >
      <GlobeAltIcon className="h-5 w-5 text-gray-600" />
      <span className="text-sm font-medium text-gray-700">{otherLang}</span>
    </button>
  );
};

export default LanguageSwitcher;

