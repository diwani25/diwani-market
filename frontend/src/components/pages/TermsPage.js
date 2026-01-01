import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronRightIcon } from '@heroicons/react/24/outline';

const TermsPage = () => {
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
                الشروط والأحكام
              </span>
            </li>
          </ol>
        </nav>

        {/* Content */}
        <div className="bg-white shadow-xl rounded-2xl p-8 md:p-12">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            الشروط والأحكام
          </h1>
          <p className="text-sm text-gray-600 mb-8">
            آخر تحديث: {new Date().toLocaleDateString(isArabic ? 'ar-SA' : 'en-US')}
          </p>

          <div className="prose prose-lg max-w-none" dir={isArabic ? 'rtl' : 'ltr'}>
            {/* القبول والموافقة */}
            <section className="mb-8">
              <h2 className="text-2xl font-semibold mb-4">
                {isArabic ? '1. القبول والموافقة' : '1. Acceptance and Agreement'}
              </h2>
              <p className="text-gray-700 leading-relaxed">
                {isArabic 
                  ? 'باستخدامك لمنصة ديواني، فإنك توافق على الالتزام بهذه الشروط والأحكام. إذا كنت لا توافق على أي من هذه الشروط، يرجى عدم استخدام المنصة.'
                  : 'By using Diwani Platform, you agree to be bound by these Terms of Service. If you do not agree to any of these terms, please do not use the platform.'
                }
              </p>
            </section>

            {/* التعريفات */}
            <section className="mb-8">
              <h2 className="text-2xl font-semibold mb-4">
                {isArabic ? '2. التعريفات' : '2. Definitions'}
              </h2>
              <ul className="list-disc list-inside space-y-2">
                <li><strong>{isArabic ? 'المنصة:' : 'Platform:'}</strong> {isArabic ? 'منصة ديواني الإلكترونية وتطبيقاتها' : 'Diwani electronic platform and its applications'}</li>
                <li><strong>{isArabic ? 'المستخدم:' : 'User:'}</strong> {isArabic ? 'أي شخص أو جهة تستخدم المنصة' : 'Any person or entity using the platform'}</li>
                <li><strong>{isArabic ? 'المورد:' : 'Supplier:'}</strong> {isArabic ? 'البائع المسجل لعرض المنتجات' : 'Registered seller offering products'}</li>
                <li><strong>{isArabic ? 'العميل:' : 'Customer:'}</strong> {isArabic ? 'المشتري المسجل في المنصة' : 'Registered buyer on the platform'}</li>
              </ul>
            </section>

            {/* شروط الاستخدام */}
            <section className="mb-8">
              <h2 className="text-2xl font-semibold mb-4">
                {isArabic ? '3. شروط الاستخدام' : '3. Terms of Use'}
              </h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                {isArabic ? 'يجب على جميع المستخدمين:' : 'All users must:'}
              </p>
              <ul className="list-disc list-inside space-y-2">
                <li>{isArabic ? 'أن يكونوا بعمر 18 سنة أو أكثر' : 'Be 18 years or older'}</li>
                <li>{isArabic ? 'تقديم معلومات صحيحة ودقيقة' : 'Provide accurate and truthful information'}</li>
                <li>{isArabic ? 'الحفاظ على سرية معلومات الحساب' : 'Maintain account confidentiality'}</li>
                <li>{isArabic ? 'الامتثال لجميع القوانين واللوائح المعمول بها' : 'Comply with all applicable laws and regulations'}</li>
              </ul>
            </section>

            {/* المسؤوليات */}
            <section className="mb-8">
              <h2 className="text-2xl font-semibold mb-4">
                {isArabic ? '4. المسؤوليات والضمانات' : '4. Liabilities and Warranties'}
              </h2>
              <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg mb-4">
                <p className="text-yellow-900">
                  <strong>{isArabic ? 'تنبيه مهم:' : 'Important Notice:'}</strong> {isArabic 
                    ? 'المنصة تُقدم "كما هي" دون أي ضمانات صريحة أو ضمنية. نحن لا نضمن أن المنصة ستكون خالية من الأخطاء أو متاحة بشكل مستمر.'
                    : 'The platform is provided "as is" without any express or implied warranties. We do not guarantee that the platform will be error-free or continuously available.'
                  }
                </p>
              </div>
            </section>

            {/* القانون الحاكم */}
            <section className="mb-8">
              <h2 className="text-2xl font-semibold mb-4">
                {isArabic ? '5. القانون الحاكم والاختصاص القضائي' : '5. Governing Law and Jurisdiction'}
              </h2>
              <p className="text-gray-700 leading-relaxed">
                {isArabic 
                  ? 'تخضع هذه الشروط والأحكام وتُفسر وفقاً لأنظمة المملكة العربية السعودية. أي نزاع ينشأ عن أو يتعلق بهذه الشروط يخضع للاختصاص القضائي الحصري لمحاكم المملكة العربية السعودية.'
                  : 'These terms are governed by and construed in accordance with the laws of the Kingdom of Saudi Arabia. Any dispute arising from or related to these terms is subject to the exclusive jurisdiction of the courts of Saudi Arabia.'
                }
              </p>
            </section>

            {/* Contact Information */}
            <section className="mb-8">
              <h2 className="text-2xl font-semibold mb-4">
                {isArabic ? '6. معلومات الاتصال' : '6. Contact Information'}
              </h2>
              <div className="p-4 bg-gray-50 rounded-lg">
                <p className="font-medium">{isArabic ? 'البريد الإلكتروني:' : 'Email:'} legal@diwanico.com</p>
                <p className="font-medium">{isArabic ? 'الهاتف:' : 'Phone:'} +966 11 XXX XXXX</p>
                <p className="font-medium">{isArabic ? 'العنوان:' : 'Address:'} {isArabic ? 'الرياض، المملكة العربية السعودية' : 'Riyadh, Saudi Arabia'}</p>
              </div>
            </section>

            {/* Acceptance Statement */}
            <section className="mt-12 p-6 bg-green-50 rounded-lg border border-green-200">
              <p className="text-sm text-green-900 font-medium">
                {isArabic 
                  ? '✓ باستخدامك للمنصة، فإنك تقر بأنك قرأت وفهمت ووافقت على جميع الشروط والأحكام المذكورة أعلاه.'
                  : '✓ By using the platform, you acknowledge that you have read, understood, and agreed to all the terms and conditions stated above.'
                }
              </p>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TermsPage;
