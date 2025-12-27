import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { ShieldCheckIcon, XMarkIcon } from '@heroicons/react/24/outline';

const CookieConsent = () => {
                                        const { t } = useTranslation();
                                        const [isVisible, setIsVisible] = useState(false);

                                        useEffect(() => {
                                                                                const consent = localStorage.getItem('diwani_cookie_consent');
                                                                                if (!consent) {
                                                                                                                        const timer = setTimeout(() => setIsVisible(true), 2000);
                                                                                                                        return () => clearTimeout(timer);
                                                                                }
                                        }, []);

                                        const handleAccept = () => {
                                                                                localStorage.setItem('diwani_cookie_consent', 'accepted');
                                                                                setIsVisible(false);
                                        };

                                        const handleDecline = () => {
                                                                                localStorage.setItem('diwani_cookie_consent', 'declined');
                                                                                setIsVisible(false);
                                        };

                                        if (!isVisible) return null;

                                        return (
                                                                                <div className="fixed bottom-6 left-6 right-6 md:left-auto md:right-10 md:max-w-md z-[100] animate-in slide-in-from-bottom-10 duration-700">
                                                                                                                        <div className="bg-[#0f172aff]/90 backdrop-blur-2xl border border-white/10 p-6 rounded-[2rem] shadow-2xl relative overflow-hidden group">
                                                                                                                                                                {/* Decorative background glow */}
                                                                                                                                                                <div className="absolute -top-10 -right-10 w-32 h-32 bg-[#C5A028]/10 rounded-full blur-3xl group-hover:bg-[#C5A028]/20 transition-all duration-700"></div>

                                                                                                                                                                <div className="flex items-start gap-4 relative z-10">
                                                                                                                                                                                                        <div className="w-12 h-12 bg-[#C5A028]/10 rounded-2xl flex items-center justify-center shrink-0 border border-[#C5A028]/20 text-[#C5A028]">
                                                                                                                                                                                                                                                <ShieldCheckIcon className="w-7 h-7" />
                                                                                                                                                                                                        </div>

                                                                                                                                                                                                        <div className="flex-1">
                                                                                                                                                                                                                                                <h4 className="text-white font-bold text-lg mb-2">{t('cookies.title')}</h4>
                                                                                                                                                                                                                                                <p className="text-white/60 text-sm leading-relaxed mb-6">
                                                                                                                                                                                                                                                                                        {t('cookies.description')}
                                                                                                                                                                                                                                                </p>

                                                                                                                                                                                                                                                <div className="flex items-center gap-3">
                                                                                                                                                                                                                                                                                        <button
                                                                                                                                                                                                                                                                                                                                onClick={handleAccept}
                                                                                                                                                                                                                                                                                                                                className="flex-1 bg-gradient-to-r from-[#C5A028] to-[#E8C55A] text-[#0f172a] font-black py-3 rounded-xl hover:scale-[1.02] transition-all text-sm uppercase tracking-wider"
                                                                                                                                                                                                                                                                                        >
                                                                                                                                                                                                                                                                                                                                {t('cookies.accept')}
                                                                                                                                                                                                                                                                                        </button>
                                                                                                                                                                                                                                                                                        <button
                                                                                                                                                                                                                                                                                                                                onClick={handleDecline}
                                                                                                                                                                                                                                                                                                                                className="px-4 py-3 text-white/40 hover:text-white transition-colors text-xs font-bold underline underline-offset-4"
                                                                                                                                                                                                                                                                                        >
                                                                                                                                                                                                                                                                                                                                {t('cookies.manage')}
                                                                                                                                                                                                                                                                                        </button>
                                                                                                                                                                                                                                                </div>
                                                                                                                                                                                                        </div>

                                                                                                                                                                                                        <button
                                                                                                                                                                                                                                                onClick={() => setIsVisible(false)}
                                                                                                                                                                                                                                                className="text-white/20 hover:text-white transition-colors p-1"
                                                                                                                                                                                                        >
                                                                                                                                                                                                                                                <XMarkIcon className="w-5 h-5" />
                                                                                                                                                                                                        </button>
                                                                                                                                                                </div>
                                                                                                                        </div>
                                                                                </div>
                                        );
};

export default CookieConsent;
