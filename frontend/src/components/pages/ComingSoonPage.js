/**
 * صفحة "قريباً" - منصة ديواني
 * ============================
 * 
 * صفحة موحدة تعرض للمستخدم أن هذه الميزة قيد التطوير
 */

import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
                                        RocketLaunchIcon,
                                        ArrowRightIcon,
                                        HomeIcon
} from '@heroicons/react/24/outline';

const ComingSoonPage = () => {
                                        const { t } = useTranslation();
                                        const location = useLocation();

                                        // تحديد اسم الصفحة بناءً على المسار
                                        const getPageInfo = () => {
                                                                                const path = location.pathname;

                                                                                const pageMap = {
                                                                                                                        '/academy': { name: 'أكاديمية ديواني', icon: '🎓', description: 'دورات تدريبية متخصصة في مجال مواد البناء' },
                                                                                                                        '/blog': { name: 'المدونة', icon: '📝', description: 'مقالات ونصائح من خبراء الصناعة' },
                                                                                                                        '/resources/blog': { name: 'المدونة', icon: '📝', description: 'مقالات ونصائح من خبراء الصناعة' },
                                                                                                                        '/resources/guides': { name: 'الأدلة والمقالات', icon: '📚', description: 'دليلك الشامل لمواد البناء' },
                                                                                                                        '/resources/faqs': { name: 'الأسئلة الشائعة', icon: '❓', description: 'إجابات لأكثر الأسئلة شيوعاً' },
                                                                                                                        '/resources/support': { name: 'الدعم الفني', icon: '🛠️', description: 'فريق دعم متخصص لمساعدتك' },
                                                                                                                        '/updates': { name: 'التحديثات', icon: '🆕', description: 'آخر الأخبار والتحديثات' },
                                                                                                                        '/pricing': { name: 'الأسعار', icon: '💰', description: 'باقات مرنة تناسب احتياجاتك' },
                                                                                                                        '/affiliate': { name: 'برنامج الشراكة', icon: '🤝', description: 'انضم لشبكة شركائنا واربح' },
                                                                                                                        '/about': { name: 'من نحن', icon: '🏢', description: 'تعرف على قصة ديواني' },
                                                                                                                        '/team': { name: 'فريقنا', icon: '👥', description: 'الفريق الذي يقف خلف المنصة' },
                                                                                                                        '/support': { name: 'الدعم', icon: '💬', description: 'نحن هنا لمساعدتك' },
                                                                                                                        '/contact': { name: 'تواصل معنا', icon: '📞', description: 'نسعد بتواصلك معنا' },
                                                                                                                        '/help': { name: 'المساعدة', icon: '🆘', description: 'دليل استخدام المنصة' },
                                                                                                                        '/solutions/payments': { name: 'حلول الدفع', icon: '💳', description: 'خيارات دفع آمنة ومتنوعة' },
                                                                                                                        '/solutions/logistics': { name: 'حلول الشحن', icon: '🚚', description: 'توصيل سريع وآمن' },
                                                                                                                        '/solutions/pro': { name: 'ديواني برو', icon: '⭐', description: 'باقة المحترفين' },
                                                                                                                        '/ai-advisor': { name: 'المستشار الذكي', icon: '🤖', description: 'مستشارك التقني بالذكاء الاصطناعي' },
                                                                                                                        '/finance': { name: 'الإدارة المالية', icon: '📊', description: 'تقارير مالية شاملة' },
                                                                                };

                                                                                return pageMap[path] || {
                                                                                                                        name: 'هذه الصفحة',
                                                                                                                        icon: '🚀',
                                                                                                                        description: 'ميزة جديدة قيد التطوير'
                                                                                };
                                        };

                                        const pageInfo = getPageInfo();

                                        return (
                                                                                <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center px-4">
                                                                                                                        <div className="max-w-lg w-full text-center">
                                                                                                                                                                {/* أيقونة متحركة */}
                                                                                                                                                                <div className="mb-8">
                                                                                                                                                                                                        <div className="w-32 h-32 mx-auto bg-gradient-to-br from-amber-400 to-amber-600 rounded-3xl flex items-center justify-center shadow-2xl shadow-amber-500/30 animate-pulse">
                                                                                                                                                                                                                                                <span className="text-6xl">{pageInfo.icon}</span>
                                                                                                                                                                                                        </div>
                                                                                                                                                                </div>

                                                                                                                                                                {/* العنوان */}
                                                                                                                                                                <h1 className="text-4xl md:text-5xl font-black text-white mb-4">
                                                                                                                                                                                                        {pageInfo.name}
                                                                                                                                                                </h1>

                                                                                                                                                                {/* الوصف */}
                                                                                                                                                                <p className="text-xl text-slate-400 mb-4">
                                                                                                                                                                                                        {pageInfo.description}
                                                                                                                                                                </p>

                                                                                                                                                                {/* رسالة قريباً */}
                                                                                                                                                                <div className="inline-flex items-center gap-2 bg-amber-500/20 text-amber-400 px-6 py-3 rounded-full border border-amber-500/30 mb-8">
                                                                                                                                                                                                        <RocketLaunchIcon className="h-5 w-5 animate-bounce" />
                                                                                                                                                                                                        <span className="font-bold">قريباً جداً</span>
                                                                                                                                                                </div>

                                                                                                                                                                <p className="text-slate-500 mb-12">
                                                                                                                                                                                                        نعمل بجد لإطلاق هذه الميزة. سنُعلمك فور توفرها!
                                                                                                                                                                </p>

                                                                                                                                                                {/* أزرار */}
                                                                                                                                                                <div className="flex flex-col sm:flex-row gap-4 justify-center">
                                                                                                                                                                                                        <Link
                                                                                                                                                                                                                                                to="/"
                                                                                                                                                                                                                                                className="inline-flex items-center justify-center gap-2 bg-white text-slate-900 px-8 py-4 rounded-xl font-bold hover:bg-slate-100 transition-all"
                                                                                                                                                                                                        >
                                                                                                                                                                                                                                                <HomeIcon className="h-5 w-5" />
                                                                                                                                                                                                                                                العودة للرئيسية
                                                                                                                                                                                                        </Link>
                                                                                                                                                                                                        <Link
                                                                                                                                                                                                                                                to="/products"
                                                                                                                                                                                                                                                className="inline-flex items-center justify-center gap-2 bg-amber-500 text-slate-900 px-8 py-4 rounded-xl font-bold hover:bg-amber-400 transition-all"
                                                                                                                                                                                                        >
                                                                                                                                                                                                                                                تصفح المنتجات
                                                                                                                                                                                                                                                <ArrowRightIcon className="h-5 w-5 rotate-180" />
                                                                                                                                                                                                        </Link>
                                                                                                                                                                </div>

                                                                                                                                                                {/* Footer */}
                                                                                                                                                                <p className="mt-16 text-slate-600 text-sm">
                                                                                                                                                                                                        © 2025 ديواني - منصة مواد البناء السعودية
                                                                                                                                                                </p>
                                                                                                                        </div>
                                                                                </div>
                                        );
};

export default ComingSoonPage;
