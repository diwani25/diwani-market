import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../App';
import { useToast } from '../ui/toast';
import { PhoneIcon, KeyIcon } from '@heroicons/react/24/outline';
import axios from '../../config/axios/interceptors';
import LanguageSwitcher from '../ui/LanguageSwitcher';

const LoginPage = () => {
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';
  
  const [step, setStep] = useState('phone');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [countdown, setCountdown] = useState(0);

  const { login, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const from = location.state?.from?.pathname || '/dashboard';

  useEffect(() => {
    if (isAuthenticated) navigate(from, { replace: true });
  }, [isAuthenticated, navigate, from]);

  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  const formatPhone = (value) => {
    let cleaned = value.replace(/\D/g, '');
    if (cleaned.startsWith('966')) cleaned = '0' + cleaned.slice(3);
    if (cleaned.startsWith('5') && cleaned.length <= 9) cleaned = '0' + cleaned;
    return cleaned.slice(0, 10);
  };

  const validatePhone = (phoneNumber) => /^05\d{8}$/.test(phoneNumber.replace(/\D/g, ''));

  const handleSendOTP = async (e) => {
    e.preventDefault();
    if (!phone) { setErrors({ phone: t('errors.required') }); return; }
    if (!validatePhone(phone)) { setErrors({ phone: t('errors.invalidPhone') }); return; }

    setLoading(true);
    setErrors({});

    try {
      const response = await axios.post('/users/auth/login', { phone_number: phone });
      // Backend returns message on success, error field on failure
      if (response.data.message && response.data.expires_in) {
        setStep('otp');
        setCountdown(response.data.resend_after || 60);
        toast.success(t('success.sent'));
      } else {
        setErrors({ phone: response.data.error || t('errors.phoneNotRegistered') });
      }
    } catch (error) {
      const msg = error.response?.data?.error || error.response?.data?.detail || t('errors.serverError');
      if (msg.includes('غير مسجل') || msg.includes('not registered')) {
        setErrors({ phone: t('errors.phoneNotRegistered') });
      } else {
        setErrors({ phone: msg });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOTP = async (e) => {
    e.preventDefault();
    if (!otp || otp.length !== 6) { setErrors({ otp: t('errors.invalidOtp') }); return; }

    setLoading(true);
    setErrors({});

    try {
      const response = await axios.post('/users/auth/verify', { phone_number: phone, code: otp });
      if (response.data.access_token) {
        const result = await login({
          access_token: response.data.access_token,
          refresh_token: response.data.refresh_token,
          user: response.data.user
        });
        if (result.success) {
          toast.success(t('success.saved'), `مرحباً ${response.data.user?.first_name || ''}!`);
          navigate(from, { replace: true });
        }
      } else {
        setErrors({ otp: t('errors.invalidOtp') });
      }
    } catch (error) {
      const msg = error.response?.data?.error || error.response?.data?.detail || t('errors.serverError');
      setErrors({ otp: msg });
    } finally {
      setLoading(false);
    }
  };

  const handleResendOTP = async () => {
    if (countdown > 0) return;
    setLoading(true);
    try {
      await axios.post('/users/auth/login', { phone_number: phone });
      setCountdown(60);
      setOtp('');
      toast.success(t('success.sent'));
    } catch (error) {
      toast.error('Error', t('errors.serverError'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900 py-8 px-4 sm:px-6 lg:px-8 relative overflow-hidden flex items-center justify-center">
      {/* Background */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-blue-500/20 rounded-full blur-3xl"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-purple-500/20 rounded-full blur-3xl"></div>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-gradient-to-r from-blue-500/10 to-cyan-500/10 rounded-full blur-3xl"></div>
      </div>

      <div className="max-w-md w-full relative z-10">
        {/* Language */}
        <div className="flex justify-end mb-4">
          <LanguageSwitcher className="bg-white/10 border-white/20 text-white hover:bg-white/20" />
        </div>

        {/* Header */}
        <div className="text-center mb-8">
          <Link to="/" className="inline-block">
            <div className="mx-auto h-20 w-20 bg-gradient-to-br from-amber-400 via-orange-500 to-red-500 rounded-3xl flex items-center justify-center mb-6 shadow-2xl shadow-orange-500/30 transform hover:scale-105 transition-transform">
              <span className="text-white font-black text-3xl">د</span>
            </div>
          </Link>
          <h2 className="text-4xl font-black text-white mb-3">
            {step === 'phone' ? t('auth.login.title') : t('auth.otp.title')}
          </h2>
          <p className="text-white/70 text-lg">
            {step === 'phone' ? t('auth.login.subtitle') : `${t('auth.otp.subtitle')} ${phone}`}
          </p>
        </div>

        {/* Form */}
        <div className="bg-white/95 backdrop-blur-xl p-8 rounded-3xl shadow-2xl border border-white/20">
          {step === 'phone' ? (
            <form className="space-y-6" onSubmit={handleSendOTP}>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">{t('auth.login.phone')}</label>
                <div className="relative">
                  <div className={`absolute inset-y-0 ${isRTL ? 'right-0 pr-4' : 'left-0 pl-4'} flex items-center pointer-events-none`}>
                    <PhoneIcon className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    type="tel"
                    inputMode="numeric"
                    value={phone}
                    onChange={(e) => { setPhone(formatPhone(e.target.value)); setErrors({}); }}
                    className={`w-full ${isRTL ? 'pr-12 pl-4' : 'pl-12 pr-4'} py-4 border-2 rounded-2xl focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500 transition-all text-lg font-medium ${
                      errors.phone ? 'border-red-300 bg-red-50' : 'border-gray-200'
                    }`}
                    placeholder={t('auth.login.phonePlaceholder')}
                    maxLength={10}
                    dir="ltr"
                  />
                </div>
                {errors.phone && <p className="mt-2 text-sm text-red-600 font-medium">{errors.phone}</p>}
              </div>

              <button type="submit" disabled={loading} className="w-full bg-gradient-to-r from-amber-500 via-orange-500 to-red-500 text-white py-4 rounded-2xl font-bold text-lg shadow-lg shadow-orange-500/30 hover:shadow-xl transform hover:-translate-y-0.5 transition-all disabled:opacity-50">
                {loading ? (
                  <span className="flex items-center justify-center gap-3">
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    {t('auth.login.sending')}
                  </span>
                ) : t('auth.login.sendOtp')}
              </button>
            </form>
          ) : (
            <form className="space-y-6" onSubmit={handleVerifyOTP}>
              <div className="text-center mb-4">
                <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-amber-100 to-orange-100 rounded-2xl mb-4">
                  <KeyIcon className="h-8 w-8 text-amber-600" />
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2 text-center">{t('auth.otp.code')}</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={otp}
                  onChange={(e) => { setOtp(e.target.value.replace(/\D/g, '').slice(0, 6)); setErrors({}); }}
                  className={`w-full py-5 border-2 rounded-2xl text-center text-3xl font-bold tracking-[0.5em] focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500 transition-all ${
                    errors.otp ? 'border-red-300 bg-red-50' : 'border-gray-200'
                  }`}
                  placeholder="••••••"
                  maxLength={6}
                  autoComplete="one-time-code"
                  autoFocus
                />
                {errors.otp && <p className="mt-2 text-sm text-red-600 font-medium text-center">{errors.otp}</p>}
              </div>

              <button type="submit" disabled={loading || otp.length !== 6} className="w-full bg-gradient-to-r from-amber-500 via-orange-500 to-red-500 text-white py-4 rounded-2xl font-bold text-lg shadow-lg disabled:opacity-50 transition-all">
                {loading ? t('auth.otp.verifying') : t('auth.otp.verify')}
              </button>

              <div className="flex flex-col items-center gap-3">
                <button type="button" onClick={handleResendOTP} disabled={countdown > 0 || loading}
                  className={`text-sm font-semibold ${countdown > 0 ? 'text-gray-400' : 'text-amber-600 hover:text-amber-700'}`}>
                  {countdown > 0 ? `${t('auth.otp.resendIn')} ${countdown} ${t('auth.otp.seconds')}` : t('auth.otp.resend')}
                </button>
                <button type="button" onClick={() => { setStep('phone'); setOtp(''); }} className="text-sm text-gray-500 hover:text-gray-700">
                  {t('auth.otp.changePhone')}
                </button>
              </div>
            </form>
          )}

          {/* Register link */}
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-200" /></div>
            <div className="relative flex justify-center text-sm"><span className="px-4 bg-white text-gray-500">{t('common.or')}</span></div>
          </div>
          <div className="text-center">
            <p className="text-gray-600">
              {t('auth.login.noAccount')}{' '}
              <Link to="/register" className="font-bold text-amber-600 hover:text-amber-700">{t('auth.login.createAccount')}</Link>
            </p>
          </div>
        </div>

        {/* Terms */}
        <div className="text-center mt-6">
          <p className="text-xs text-white/60">
            {t('auth.login.terms')}{' '}
            <Link to="/terms" className="text-amber-400 hover:text-amber-300">{t('auth.login.termsLink')}</Link>
            {' '}{t('common.and')}{' '}
            <Link to="/privacy" className="text-amber-400 hover:text-amber-300">{t('auth.login.privacyLink')}</Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
