import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronRightIcon } from '@heroicons/react/24/outline';

const PrivacyPage = () => {
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language === 'ar';

  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <nav className="flex mb-8" aria-label="Breadcrumb">
          <ol className="flex items-center space-x-2 space-x-reverse">
            <li>
              <Link to="/" className="text-gray-500 hover:text-gray-700">
                {t('nav.home')}
              </Link>
            </li>
            <ChevronRightIcon className="h-4 w-4 text-gray-400" />
            <li>
              <span className="text-gray-900 font-medium">
                سياسة الخصوصية
              </span>
            </li>
          </ol>
        </nav>

        {/* Content */}
        <div className="bg-white shadow-xl rounded-2xl p-8 md:p-12">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            سياسة الخصوصية
          </h1>
          <p className="text-sm text-gray-600 mb-8">
            آخر تحديث: {new Date().toLocaleDateString(isArabic ? 'ar-SA' : 'en-US')}
          </p>

          <div className="prose prose-lg max-w-none" dir={isArabic ? 'rtl' : 'ltr'}>
            {/* مقدمة */}
            <section className="mb-8">
              <h2 className="text-2xl font-semibold mb-4">
                {isArabic ? 'مقدمة' : 'Introduction'}
              </h2>
              <p className="text-gray-700 leading-relaxed">
                {isArabic 
                  ? 'نحن في منصة ديواني نلتزم بحماية خصوصيتك وفقاً لنظام حماية البيانات الشخصية السعودي (PDPL) واللوائح ذات الصلة. توضح هذه السياسة كيفية جمع واستخدام وحماية بياناتك الشخصية.'
                  : 'At Diwani Platform, we are committed to protecting your privacy in accordance with the Saudi Personal Data Protection Law (PDPL) and related regulations. This policy explains how we collect, use, and protect your personal data.'
                }
              </p>
            </section>

            {/* البيانات التي نجمعها */}
            <section className="mb-8">
              <h2 className="text-2xl font-semibold mb-4">
                {isArabic ? 'البيانات التي نجمعها' : 'Data We Collect'}
              </h2>
              <ul className="list-disc list-inside space-y-2">
                <li>{isArabic ? 'معلومات الحساب (الاسم، البريد الإلكتروني، رقم الهاتف)' : 'Account information (name, email, phone number)'}</li>
                <li>{isArabic ? 'معلومات العمل (السجل التجاري، الموقع، نوع النشاط)' : 'Business information (commercial registration, location, business type)'}</li>
                <li>{isArabic ? 'سجل المعاملات والطلبات' : 'Transaction and order history'}</li>
                <li>{isArabic ? 'بيانات الاستخدام وسجلات الدخول' : 'Usage data and access logs'}</li>
              </ul>
            </section>

            {/* كيف نستخدم البيانات */}
            <section className="mb-8">
              <h2 className="text-2xl font-semibold mb-4">
                {isArabic ? 'كيف نستخدم بياناتك' : 'How We Use Your Data'}
              </h2>
              <ul className="list-disc list-inside space-y-2">
                <li>{isArabic ? 'تقديم خدمات المنصة وتنفيذ الطلبات' : 'Providing platform services and fulfilling orders'}</li>
                <li>{isArabic ? 'التواصل معك بخصوص حسابك وطلباتك' : 'Communicating about your account and orders'}</li>
                <li>{isArabic ? 'تحسين خدماتنا وتجربة المستخدم' : 'Improving our services and user experience'}</li>
                <li>{isArabic ? 'الامتثال للمتطلبات القانونية والتنظيمية' : 'Complying with legal and regulatory requirements'}</li>
              </ul>
            </section>

            {/* حماية البيانات */}
            <section className="mb-8">
              <h2 className="text-2xl font-semibold mb-4">
                {isArabic ? 'حماية البيانات' : 'Data Protection'}
              </h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                {isArabic 
                  ? 'نستخدم أحدث تقنيات التشفير والحماية لضمان أمان بياناتك:'
                  : 'We use state-of-the-art encryption and security technologies to protect your data:'
                }
              </p>
              <ul className="list-disc list-inside space-y-2">
                <li>{isArabic ? 'تشفير SSL/TLS لجميع الاتصالات' : 'SSL/TLS encryption for all communications'}</li>
                <li>{isArabic ? 'تشفير البيانات الحساسة في قواعد البيانات' : 'Encryption of sensitive data in databases'}</li>
                <li>{isArabic ? 'مراقبة أمنية على مدار الساعة' : '24/7 security monitoring'}</li>
                <li>{isArabic ? 'نسخ احتياطية منتظمة ومشفرة' : 'Regular encrypted backups'}</li>
              </ul>
            </section>

            {/* حقوقك */}
            <section className="mb-8">
              <h2 className="text-2xl font-semibold mb-4">
                {isArabic ? 'حقوقك' : 'Your Rights'}
              </h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                {isArabic 
                  ? 'وفقاً لنظام حماية البيانات الشخصية السعودي، لديك الحق في:'
                  : 'Under the Saudi Personal Data Protection Law, you have the right to:'
                }
              </p>
              <ul className="list-disc list-inside space-y-2">
                <li>{isArabic ? 'الوصول إلى بياناتك الشخصية' : 'Access your personal data'}</li>
                <li>{isArabic ? 'تصحيح البيانات غير الدقيقة' : 'Correct inaccurate data'}</li>
                <li>{isArabic ? 'حذف بياناتك (مع مراعاة المتطلبات القانونية)' : 'Delete your data (subject to legal requirements)'}</li>
                <li>{isArabic ? 'الاعتراض على معالجة بياناتك' : 'Object to data processing'}</li>
                <li>{isArabic ? 'نقل بياناتك' : 'Data portability'}</li>
              </ul>
            </section>

            {/* ملفات تعريف الارتباط */}
            <section className="mb-8">
              <h2 className="text-2xl font-semibold mb-4">
                {isArabic ? 'ملفات تعريف الارتباط (Cookies)' : 'Cookies'}
              </h2>
              <p className="text-gray-700 leading-relaxed">
                {isArabic 
                  ? 'نستخدم ملفات تعريف الارتباط لتحسين تجربتك على المنصة. يمكنك التحكم في إعدادات ملفات تعريف الارتباط من خلال متصفحك.'
                  : 'We use cookies to improve your experience on the platform. You can control cookie settings through your browser.'
                }
              </p>
            </section>

            {/* التواصل */}
            <section className="mb-8">
              <h2 className="text-2xl font-semibold mb-4">
                {isArabic ? 'اتصل بنا' : 'Contact Us'}
              </h2>
              <p className="text-gray-700 leading-relaxed">
                {isArabic 
                  ? 'للاستفسارات حول سياسة الخصوصية أو ممارسة حقوقك، يرجى التواصل معنا:'
                  : 'For inquiries about our privacy policy or to exercise your rights, please contact us:'
                }
              </p>
              <div className="mt-4 p-4 bg-gray-50 rounded-lg">
                <p className="font-medium">{isArabic ? 'البريد الإلكتروني:' : 'Email:'} privacy@diwanico.com</p>
                <p className="font-medium">{isArabic ? 'الهاتف:' : 'Phone:'} +966 11 XXX XXXX</p>
                <p className="font-medium">{isArabic ? 'العنوان:' : 'Address:'} {isArabic ? 'الرياض، المملكة العربية السعودية' : 'Riyadh, Saudi Arabia'}</p>
              </div>
            </section>

            {/* PDPL Compliance Notice */}
            <section className="mt-12 p-6 bg-blue-50 rounded-lg border border-blue-200">
              <p className="text-sm text-blue-900 font-medium">
                {isArabic 
                  ? '⚖️ هذه السياسة متوافقة مع نظام حماية البيانات الشخصية السعودي (PDPL) الصادر بالمرسوم الملكي رقم (م/19) وتاريخ 1443/2/9هـ'
                  : '⚖️ This policy complies with the Saudi Personal Data Protection Law (PDPL) issued by Royal Decree No. (M/19) dated 9/2/1443H'
                }
              </p>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PrivacyPage;
