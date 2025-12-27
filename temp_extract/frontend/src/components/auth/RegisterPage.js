import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../App';
import { useToast } from '../ui/toast';
import axios from '../../config/axios/interceptors';
import LanguageSwitcher from '../ui/LanguageSwitcher';
import {
  PhoneIcon,
  KeyIcon,
  UserIcon,
  BuildingOfficeIcon,
  EnvelopeIcon,
  CheckCircleIcon,
  TruckIcon,
  IdentificationIcon,
  ArrowRightIcon,
  ArrowLeftIcon
} from '@heroicons/react/24/outline';

const RegisterPage = () => {
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';
  
  // خطوات التسجيل: phone -> otp -> details -> complete
  const [step, setStep] = useState('phone');
  const [userType, setUserType] = useState('customer');

  // بيانات المستخدم
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    email: '',
    company_name: '',
    commercial_register: '',
    tax_number: '',
    national_id: '',
    license_number: '',
    license_expiry: '',
    vehicle_type: '',
    vehicle_model: '',
    vehicle_plate: '',
  });

  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [countdown, setCountdown] = useState(0);

  const { login, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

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
      await axios.post('/users/auth/register/request-otp', { phone_number: phone, user_type: userType });
      setStep('otp');
      setCountdown(60);
      toast.success(t('success.sent'), t('auth.otp.subtitle') + ' ' + phone);
    } catch (error) {
      const msg = error.response?.data?.error || error.response?.data?.detail || t('errors.serverError');
      if (error.response?.status === 400 && msg.includes('مسجل')) {
        setErrors({ phone: t('errors.phoneExists') });
      } else {
        setErrors({ phone: msg });
      }
      toast.error('Error', msg);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOTP = async (e) => {
    e.preventDefault();
    if (!otp || otp.length !== 6) { setErrors({ otp: t('errors.invalidOtp') }); return; }
    setStep('details');
    setErrors({});
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    const newErrors = {};

    if (!formData.first_name.trim()) newErrors.first_name = t('errors.required');
    if (!formData.last_name.trim()) newErrors.last_name = t('errors.required');

    if (userType === 'vendor') {
      if (!formData.email) newErrors.email = t('errors.required');
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) newErrors.email = t('errors.invalidEmail');
      if (!formData.company_name.trim()) newErrors.company_name = t('errors.required');
    }

    if (userType === 'driver') {
      if (!formData.national_id.trim()) newErrors.national_id = t('errors.required');
      else if (!/^\d{10}$/.test(formData.national_id)) newErrors.national_id = t('errors.required');
      if (!formData.license_number.trim()) newErrors.license_number = t('errors.required');
      if (!formData.license_expiry) newErrors.license_expiry = t('errors.required');
      if (!formData.vehicle_type.trim()) newErrors.vehicle_type = t('errors.required');
    }

    if (Object.keys(newErrors).length > 0) { setErrors(newErrors); return; }

    setLoading(true);
    setErrors({});

    try {
      const endpoints = { vendor: '/users/auth/register/vendor', driver: '/users/auth/register/driver', customer: '/users/auth/register/customer' };
      const registerData = {
        phone_number: phone,
        otp_code: otp,
        first_name: formData.first_name,
        last_name: formData.last_name,
        email: formData.email || undefined,
        platform: 'web',
        ...(userType === 'vendor' && {
          company_name: formData.company_name,
          commercial_register: formData.commercial_register || undefined,
          tax_number: formData.tax_number || undefined,
        }),
        ...(userType === 'driver' && {
          national_id: formData.national_id,
          license_number: formData.license_number,
          license_expiry: formData.license_expiry,
          vehicle_type: formData.vehicle_type,
          vehicle_model: formData.vehicle_model || undefined,
          vehicle_plate: formData.vehicle_plate || undefined,
        }),
      };

      const response = await axios.post(endpoints[userType], registerData);
      const result = await login({ access_token: response.data.access_token, refresh_token: response.data.refresh_token, user: response.data.user });

      if (result.success) {
        setStep('complete');
        toast.success(t('auth.register.success'), `${t('auth.register.successMessage')}`);
        setTimeout(() => navigate('/dashboard', { replace: true }), 2000);
      }
    } catch (error) {
      const msg = error.response?.data?.error || error.response?.data?.detail || t('errors.serverError');
      if (msg.includes('OTP') || msg.includes('رمز')) {
        setStep('otp');
        setErrors({ otp: t('errors.invalidOtp') });
      } else {
        setErrors({ general: msg });
      }
      toast.error('Error', msg);
    } finally {
      setLoading(false);
    }
  };

  const handleResendOTP = async () => {
    if (countdown > 0) return;
    setLoading(true);
    try {
      await axios.post('/users/auth/register/request-otp', { phone_number: phone, user_type: userType });
      setCountdown(60);
      setOtp('');
      toast.success(t('success.sent'));
    } catch (error) {
      toast.error('Error', t('errors.serverError'));
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors(prev => ({ ...prev, [name]: '' }));
  };

  // شاشة الإكمال
  if (step === 'complete') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-emerald-50 via-teal-50 to-cyan-50 py-12 px-4">
        <div className="max-w-md w-full text-center">
          <div className="mx-auto h-24 w-24 bg-gradient-to-br from-emerald-400 to-teal-500 rounded-3xl flex items-center justify-center mb-8 shadow-2xl shadow-emerald-200 animate-bounce">
            <CheckCircleIcon className="h-12 w-12 text-white" />
          </div>
          <h2 className="text-4xl font-black text-gray-900 mb-4">{t('auth.register.success')}</h2>
          <p className="text-gray-600 mb-8 text-lg">{t('auth.register.successMessage')}</p>
          <div className="flex justify-center">
            <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
          </div>
        </div>
      </div>
    );
  }

  const userTypes = [
    { id: 'customer', icon: UserIcon, color: 'blue', gradient: 'from-blue-500 to-indigo-600' },
    { id: 'vendor', icon: BuildingOfficeIcon, color: 'amber', gradient: 'from-amber-500 to-orange-600' },
    { id: 'driver', icon: TruckIcon, color: 'emerald', gradient: 'from-emerald-500 to-teal-600' },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 py-8 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Background decorations */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-purple-500/20 rounded-full blur-3xl"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-blue-500/20 rounded-full blur-3xl"></div>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-gradient-to-r from-purple-500/10 to-pink-500/10 rounded-full blur-3xl"></div>
      </div>

      <div className="max-w-lg mx-auto relative z-10">
        {/* Language Switcher */}
        <div className="flex justify-end mb-4">
          <LanguageSwitcher className="bg-white/10 border-white/20 text-white hover:bg-white/20" />
        </div>

        {/* Header */}
        <div className="text-center mb-8">
          <div className="mx-auto h-20 w-20 bg-gradient-to-br from-amber-400 via-orange-500 to-red-500 rounded-3xl flex items-center justify-center mb-6 shadow-2xl shadow-orange-500/30 transform hover:scale-105 transition-transform">
            <span className="text-white font-black text-3xl">د</span>
          </div>
          <h2 className="text-4xl font-black text-white mb-3">
            {step === 'phone' && t('auth.register.title')}
            {step === 'otp' && t('auth.otp.title')}
            {step === 'details' && t('auth.register.title')}
          </h2>
          <p className="text-white/70 text-lg">
            {step === 'phone' && t('auth.register.subtitle')}
            {step === 'otp' && `${t('auth.otp.subtitle')} ${phone}`}
            {step === 'details' && t('auth.register.subtitle')}
          </p>
        </div>

        {/* Progress Steps */}
        <div className="flex justify-center mb-10">
          <div className="flex items-center gap-4">
            {[1, 2, 3].map((num, idx) => (
              <React.Fragment key={num}>
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-lg transition-all duration-300 ${
                  (step === 'phone' && num === 1) || (step === 'otp' && num === 2) || (step === 'details' && num === 3)
                    ? 'bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-lg shadow-orange-500/30 scale-110'
                    : (step === 'otp' && num === 1) || (step === 'details' && num <= 2)
                    ? 'bg-emerald-500 text-white'
                    : 'bg-white/10 text-white/50'
                }`}>
                  {((step === 'otp' && num === 1) || (step === 'details' && num <= 2)) ? '✓' : num}
                </div>
                {idx < 2 && <div className={`w-12 h-1 rounded-full transition-all ${
                  (step === 'otp' && num === 1) || (step === 'details' && num <= 2) ? 'bg-emerald-500' : 'bg-white/20'
                }`}></div>}
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* Form Card */}
        <div className="bg-white/95 backdrop-blur-xl p-8 rounded-3xl shadow-2xl border border-white/20">
          {/* خطوة 1: رقم الهاتف */}
          {step === 'phone' && (
            <form className="space-y-6" onSubmit={handleSendOTP}>
              {/* نوع الحساب */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-4">{t('auth.register.accountType')}</label>
                <div className="grid grid-cols-3 gap-3">
                  {userTypes.map(({ id, icon: Icon, color, gradient }) => (
                    <label key={id} className={`relative flex flex-col items-center p-5 border-2 rounded-2xl cursor-pointer transition-all duration-300 ${
                      userType === id 
                        ? `border-${color}-500 bg-gradient-to-br ${gradient} text-white shadow-lg transform scale-105` 
                        : 'border-gray-200 hover:border-gray-300 bg-white hover:shadow-md'
                    }`}>
                      <input type="radio" name="userType" value={id} checked={userType === id} onChange={(e) => setUserType(e.target.value)} className="sr-only" />
                      <Icon className={`h-8 w-8 mb-3 ${userType === id ? 'text-white' : `text-${color}-500`}`} />
                      <div className="text-center">
                        <div className="font-bold text-sm">{t(`auth.register.${id}`)}</div>
                        <div className={`text-xs mt-1 ${userType === id ? 'text-white/80' : 'text-gray-500'}`}>{t(`auth.register.${id}Desc`)}</div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              {/* رقم الهاتف */}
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

              <button type="submit" disabled={loading} className="w-full bg-gradient-to-r from-amber-500 via-orange-500 to-red-500 text-white py-4 rounded-2xl font-bold text-lg shadow-lg shadow-orange-500/30 hover:shadow-xl hover:shadow-orange-500/40 transform hover:-translate-y-0.5 transition-all disabled:opacity-50">
                {loading ? (
                  <span className="flex items-center justify-center gap-3">
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    {t('auth.login.sending')}
                  </span>
                ) : t('auth.login.sendOtp')}
              </button>
            </form>
          )}

          {/* خطوة 2: OTP */}
          {step === 'otp' && (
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

          {/* خطوة 3: البيانات */}
          {step === 'details' && (
            <form className="space-y-5" onSubmit={handleRegister}>
              {errors.general && <div className="bg-red-50 text-red-600 p-4 rounded-2xl text-sm font-medium">{errors.general}</div>}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">{t('auth.register.firstName')}</label>
                  <input name="first_name" type="text" value={formData.first_name} onChange={handleChange}
                    className={`w-full px-4 py-3 border-2 rounded-xl focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500 transition-all ${errors.first_name ? 'border-red-300' : 'border-gray-200'}`} />
                  {errors.first_name && <p className="mt-1 text-xs text-red-600">{errors.first_name}</p>}
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">{t('auth.register.lastName')}</label>
                  <input name="last_name" type="text" value={formData.last_name} onChange={handleChange}
                    className={`w-full px-4 py-3 border-2 rounded-xl focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500 transition-all ${errors.last_name ? 'border-red-300' : 'border-gray-200'}`} />
                  {errors.last_name && <p className="mt-1 text-xs text-red-600">{errors.last_name}</p>}
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  {t('auth.register.email')} {userType === 'customer' && <span className="text-gray-400 font-normal">({t('auth.register.optional')})</span>}
                </label>
                <div className="relative">
                  <div className={`absolute inset-y-0 ${isRTL ? 'right-0 pr-4' : 'left-0 pl-4'} flex items-center pointer-events-none`}>
                    <EnvelopeIcon className="h-5 w-5 text-gray-400" />
                  </div>
                  <input name="email" type="email" value={formData.email} onChange={handleChange}
                    className={`w-full ${isRTL ? 'pr-12 pl-4' : 'pl-12 pr-4'} py-3 border-2 rounded-xl focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500 transition-all ${errors.email ? 'border-red-300' : 'border-gray-200'}`}
                    placeholder="email@example.com" dir="ltr" />
                </div>
                {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
              </div>

              {/* حقول المورد */}
              {userType === 'vendor' && (
                <div className="space-y-4 p-5 bg-gradient-to-br from-amber-50 to-orange-50 rounded-2xl border border-amber-100">
                  <h3 className="font-bold text-gray-900 flex items-center gap-2">
                    <BuildingOfficeIcon className="h-5 w-5 text-amber-600" />
                    {t('auth.register.companyName')}
                  </h3>
                  <input name="company_name" type="text" value={formData.company_name} onChange={handleChange}
                    className={`w-full px-4 py-3 border-2 rounded-xl focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500 transition-all bg-white ${errors.company_name ? 'border-red-300' : 'border-amber-200'}`}
                    placeholder={t('auth.register.companyName')} />
                  {errors.company_name && <p className="mt-1 text-xs text-red-600">{errors.company_name}</p>}
                  
                  <div className="grid grid-cols-2 gap-4">
                    <input name="commercial_register" type="text" value={formData.commercial_register} onChange={handleChange}
                      className="w-full px-4 py-3 border-2 border-amber-200 rounded-xl focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500 transition-all bg-white"
                      placeholder={t('auth.register.commercialRegister')} />
                    <input name="tax_number" type="text" value={formData.tax_number} onChange={handleChange}
                      className="w-full px-4 py-3 border-2 border-amber-200 rounded-xl focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500 transition-all bg-white"
                      placeholder={t('auth.register.taxNumber')} />
                  </div>
                </div>
              )}

              {/* حقول السائق */}
              {userType === 'driver' && (
                <div className="space-y-4 p-5 bg-gradient-to-br from-emerald-50 to-teal-50 rounded-2xl border border-emerald-100">
                  <h3 className="font-bold text-gray-900 flex items-center gap-2">
                    <IdentificationIcon className="h-5 w-5 text-emerald-600" />
                    {t('auth.register.nationalId')}
                  </h3>
                  <input name="national_id" type="text" inputMode="numeric" value={formData.national_id} onChange={handleChange}
                    className={`w-full px-4 py-3 border-2 rounded-xl bg-white ${errors.national_id ? 'border-red-300' : 'border-emerald-200'}`}
                    placeholder={t('auth.register.nationalId')} maxLength={10} />
                  {errors.national_id && <p className="mt-1 text-xs text-red-600">{errors.national_id}</p>}

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <input name="license_number" type="text" value={formData.license_number} onChange={handleChange}
                        className={`w-full px-4 py-3 border-2 rounded-xl bg-white ${errors.license_number ? 'border-red-300' : 'border-emerald-200'}`}
                        placeholder={t('auth.register.licenseNumber')} />
                      {errors.license_number && <p className="mt-1 text-xs text-red-600">{errors.license_number}</p>}
                    </div>
                    <div>
                      <input name="license_expiry" type="date" value={formData.license_expiry} onChange={handleChange}
                        className={`w-full px-4 py-3 border-2 rounded-xl bg-white ${errors.license_expiry ? 'border-red-300' : 'border-emerald-200'}`}
                        min={new Date().toISOString().split('T')[0]} />
                      {errors.license_expiry && <p className="mt-1 text-xs text-red-600">{errors.license_expiry}</p>}
                    </div>
                  </div>

                  <h4 className="font-semibold text-gray-800 flex items-center gap-2 mt-4">
                    <TruckIcon className="h-5 w-5 text-emerald-600" />
                    {t('auth.register.vehicleType')}
                  </h4>
                  <select name="vehicle_type" value={formData.vehicle_type} onChange={handleChange}
                    className={`w-full px-4 py-3 border-2 rounded-xl bg-white ${errors.vehicle_type ? 'border-red-300' : 'border-emerald-200'}`}>
                    <option value="">{t('auth.register.vehicleType')}</option>
                    <option value="motorcycle">دراجة نارية</option>
                    <option value="car">سيارة صغيرة</option>
                    <option value="van">فان</option>
                    <option value="pickup">بيك أب</option>
                    <option value="truck_small">شاحنة صغيرة</option>
                    <option value="truck_large">شاحنة كبيرة</option>
                  </select>
                  {errors.vehicle_type && <p className="mt-1 text-xs text-red-600">{errors.vehicle_type}</p>}
                </div>
              )}

              <button type="submit" disabled={loading} className="w-full bg-gradient-to-r from-amber-500 via-orange-500 to-red-500 text-white py-4 rounded-2xl font-bold text-lg shadow-lg disabled:opacity-50 transition-all">
                {loading ? (
                  <span className="flex items-center justify-center gap-3">
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    {t('auth.register.creating')}
                  </span>
                ) : t('auth.register.createAccount')}
              </button>

              <button type="button" onClick={() => setStep('otp')} className="w-full text-sm text-gray-500 hover:text-gray-700 flex items-center justify-center gap-2">
                {isRTL ? <ArrowRightIcon className="h-4 w-4" /> : <ArrowLeftIcon className="h-4 w-4" />}
                {t('common.back')}
              </button>
            </form>
          )}

          {/* رابط تسجيل الدخول */}
          {step !== 'complete' && (
            <>
              <div className="relative my-6">
                <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-200" /></div>
                <div className="relative flex justify-center text-sm"><span className="px-4 bg-white text-gray-500">{t('common.or')}</span></div>
              </div>
              <div className="text-center">
                <p className="text-gray-600">
                  {t('auth.register.hasAccount')}{' '}
                  <Link to="/login" className="font-bold text-amber-600 hover:text-amber-700">{t('auth.register.login')}</Link>
                </p>
              </div>
            </>
          )}
        </div>

        {/* شروط الاستخدام */}
        {step !== 'complete' && (
          <div className="text-center mt-6">
            <p className="text-xs text-white/60">
              {t('auth.login.terms')}{' '}
              <Link to="/terms" className="text-amber-400 hover:text-amber-300">{t('auth.login.termsLink')}</Link>
              {' '}{t('common.and')}{' '}
              <Link to="/privacy" className="text-amber-400 hover:text-amber-300">{t('auth.login.privacyLink')}</Link>
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default RegisterPage;
