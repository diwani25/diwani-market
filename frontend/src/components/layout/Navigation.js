import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../App';
import {
  HomeIcon,
  BuildingStorefrontIcon,
  UserGroupIcon,
  ShoppingCartIcon,
  ChatBubbleLeftRightIcon,
  Cog6ToothIcon,
  UserCircleIcon,
  ArrowRightOnRectangleIcon,
  Bars3Icon,
  XMarkIcon,
  ClipboardDocumentListIcon,
  DocumentTextIcon,
  SparklesIcon,
  GlobeAltIcon,
  SunIcon,
  MoonIcon
} from '@heroicons/react/24/outline';

import { useTranslation } from 'react-i18next';
import { useTheme } from '../../contexts/ThemeContext';

const Navigation = () => {
  const { t, i18n } = useTranslation();
  const { isAuthenticated, user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  
  // إغلاق القائمة عند تغيير المسار
  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location.pathname]);
  
  // Role mapping للتقليل من التكرار
  const roleLabelMap = {
    customer: t('roles.customer'),
    supplier: t('roles.supplier'),
    vendor: t('roles.supplier'), // vendor = supplier
    driver: t('roles.driver'),
    admin: t('roles.admin'),
  };

  const handleLogout = () => {
    logout();
    navigate('/');
    setIsMobileMenuOpen(false);
  };

  const toggleLanguage = () => {
    const current = i18n.resolvedLanguage || i18n.language || 'ar';
    const isArabic = String(current).toLowerCase().startsWith('ar');
    const newLang = isArabic ? 'en' : 'ar';
    i18n.changeLanguage(newLang);
    // تعيين الاتجاه على مستوى HTML element
    document.documentElement.dir = newLang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = newLang;
  };

  const navItems = React.useMemo(() => [
    { name: t('nav.home'), href: '/', icon: HomeIcon, public: true },
    { name: t('nav.products'), href: '/products', icon: BuildingStorefrontIcon, public: true },
    { name: t('nav.suppliers'), href: '/suppliers', icon: UserGroupIcon, public: true },
  ], [i18n.language]); // تعتمد على تغيير اللغة فقط

  const customerItems = React.useMemo(() => [
    { name: t('nav.dashboard'), href: '/customer/dashboard', icon: Cog6ToothIcon },
    { name: t('nav.cart'), href: '/cart', icon: ShoppingCartIcon },
    { name: t('nav.orders'), href: '/orders', icon: ClipboardDocumentListIcon },
    { name: t('tenders.myTenders.title'), href: '/tenders/my', icon: DocumentTextIcon },
  ], [i18n.language]); // تعتمد على تغيير اللغة فقط

  const supplierItems = React.useMemo(() => [
    { name: t('nav.dashboard'), href: '/supplier/dashboard', icon: Cog6ToothIcon },
    { name: t('tenders.opportunities.title'), href: '/tenders/opportunities', icon: DocumentTextIcon },
    { name: t('tenders.myProposals.title'), href: '/tenders/my-proposals', icon: DocumentTextIcon },
    { name: t('nav.orders'), href: '/orders', icon: ClipboardDocumentListIcon },
  ], [i18n.language]); // تعتمد على تغيير اللغة فقط

  const driverItems = [
    { name: t('nav.dashboard'), href: '/driver/dashboard', icon: Cog6ToothIcon },
    { name: t('nav.deliveryHistory'), href: '/driver/history', icon: ClipboardDocumentListIcon },
  ];

  const adminItems = [
    { name: t('nav.dashboard'), href: '/admin/dashboard', icon: Cog6ToothIcon },
    { name: t('nav.users'), href: '/admin/users', icon: UserGroupIcon },
    { name: t('nav.vendors'), href: '/admin/vendors', icon: BuildingStorefrontIcon },
    { name: t('nav.orders'), href: '/admin/orders', icon: ClipboardDocumentListIcon },
  ];

  const getUserSpecificItems = () => {
    if (!isAuthenticated) return [];
    if (user?.role === 'admin') return adminItems;
    if (user?.role === 'customer') return customerItems;
    if (user?.role === 'supplier' || user?.role === 'vendor') return supplierItems;
    if (user?.role === 'driver') return driverItems;
    return [];
  };

  return (
    <nav className="fixed top-0 w-full z-50 premium-glass-dark border-b border-white/5">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16 sm:h-20 md:h-24">
          {/* Logo with BETA badge */}
          <Link to="/" className="flex items-center group relative gap-4">
            <div className="relative">
              <img
                alt="ديواني"
                className="transform transition-all duration-700 group-hover:scale-110"
                src="/logo-nav.svg"
                style={{ 
                  height: '4rem',
                  width: 'auto',
                  minHeight: '4rem',
                  maxHeight: '4rem',
                  filter: 'drop-shadow(0 2px 10px rgba(245, 158, 11, 0.3)) drop-shadow(0 0 20px rgba(255, 255, 255, 0.1))'
                }}
              />
              <span className="absolute -top-2 -left-3 bg-amber-500 text-[#0f172a] text-[10px] font-black px-2 py-0.5 rounded-full rotate-[-12deg] shadow-lg animate-pulse z-20">
                BETA
              </span>
            </div>
            <div className="hidden sm:block px-3 py-1.5 border border-white/10 rounded-lg premium-glass-dark">
              <span className="text-[10px] text-amber-400 font-bold uppercase tracking-widest whitespace-nowrap">
                {t('nav.launch')}
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-2">
            {/* Home Link */}
            <Link to="/" className="nav-link-premium">
              {t('nav.home')}
            </Link>

            {/* Solutions Dropdown */}
            <div className="relative group px-4 py-6">
              <button className="flex items-center gap-1 text-white/80 group-hover:text-[#E8C55A] transition-all font-bold text-sm uppercase tracking-wider">
                {t('nav.solutions')}
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="w-4 h-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                </svg>
              </button>
              <div className="absolute top-full right-0 w-64 pt-2 scale-95 opacity-0 pointer-events-none group-hover:scale-100 group-hover:opacity-100 group-hover:pointer-events-auto transition-all duration-300">
                <div className="bg-[#0f172ae6] backdrop-blur-3xl border border-white/10 rounded-2xl p-3 shadow-2xl">
                  <Link to="/tenders/opportunities" className="dropdown-item">{t('home.footer.links.tenders')}</Link>
                  <Link to="/supplier/dashboard" className="dropdown-item">{t('home.footer.links.logistics')}</Link>
                  <Link to="/chat" className="dropdown-item">{t('home.footer.links.ai')}</Link>
                </div>
              </div>
            </div>

            {/* Industries Dropdown */}
            <div className="relative group px-4 py-6">
              <button className="flex items-center gap-1 text-white/80 group-hover:text-[#E8C55A] transition-all font-bold text-sm uppercase tracking-wider">
                {t('nav.industries')}
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="w-4 h-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                </svg>
              </button>
              <div className="absolute top-full right-0 w-[480px] pt-2 scale-95 opacity-0 pointer-events-none group-hover:scale-100 group-hover:opacity-100 group-hover:pointer-events-auto transition-all duration-300">
                <div className="bg-[#0f172ae6] backdrop-blur-3xl border border-white/10 rounded-3xl p-6 shadow-2xl grid grid-cols-2 gap-4">
                  <div>
                    <h5 className="text-[10px] text-white/30 uppercase tracking-[0.2em] mb-3">{t('nav.industriesMain')}</h5>
                    <Link to="/products?category=steel" className="dropdown-item">{t('home.footer.links.structural')}</Link>
                    <Link to="/products?category=concrete" className="dropdown-item">{t('nav.products')}</Link>
                  </div>
                  <div>
                    <h5 className="text-[10px] text-white/30 uppercase tracking-[0.2em] mb-3">{t('nav.finishing')}</h5>
                    <Link to="/products?category=tiles" className="dropdown-item">{t('home.footer.links.finishing')}</Link>
                    <Link to="/products?category=paint" className="dropdown-item">{t('home.footer.links.plumbing')}</Link>
                  </div>
                </div>
              </div>
            </div>



            {/* Public Navigation Items */}
            {navItems.filter(item => item.public || isAuthenticated).slice(1).map((item) => (
              <Link
                key={item.name}
                to={item.href}
                className="nav-link-premium"
              >
                {item.name}
              </Link>
            ))}

            {/* User Specific Items */}
            {getUserSpecificItems().map((item) => (
              <Link
                key={item.name}
                to={item.href}
                className="flex items-center space-x-2 space-x-reverse text-gray-700 hover:text-blue-600 transition-colors duration-200 px-3 py-2 rounded-lg hover:bg-blue-50"
              >
                <item.icon className="h-5 w-5" />
                <span className="font-medium">{item.name}</span>
              </Link>
            ))}

            {/* AI Advisor - The Joker Position */}
            <Link
              to="/chat"
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-[#0f172a] font-bold shadow-lg shadow-amber-500/20 hover:shadow-amber-500/40 transition-all duration-300 transform hover:-translate-y-0.5"
            >
              <SparklesIcon className="h-5 w-5 animate-pulse" />
              <span>{t('nav.aiAdvisor')}</span>
            </Link>

            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              className="flex items-center justify-center w-10 h-10 rounded-xl border border-white/20 bg-white/5 hover:bg-white/10 text-white transition-all duration-300 shadow-lg backdrop-blur-md group"
              title={theme === 'dark' ? t('common.lightMode', 'الوضع الفاتح') : t('common.darkMode', 'الوضع الداكن')}
            >
              {theme === 'dark' ? (
                <SunIcon className="h-5 w-5 text-amber-400 group-hover:rotate-180 transition-transform duration-500" />
              ) : (
                <MoonIcon className="h-5 w-5 text-slate-300 group-hover:-rotate-12 transition-transform duration-500" />
              )}
            </button>

            {/* Language Switcher & Divider */}
            <div className="h-6 w-[1px] bg-white/20 mx-2"></div>

            <button
              onClick={toggleLanguage}
              className="flex items-center gap-2 px-4 py-2 rounded-xl border border-white/20 bg-white/5 hover:bg-white/10 text-white transition-all duration-300 shadow-lg backdrop-blur-md group"
              title={t('common.language', 'اللغة')}
            >
              <GlobeAltIcon className="h-5 w-5 text-amber-500 group-hover:rotate-180 transition-transform duration-700" />
              <span className="text-sm font-bold tracking-wider">
                {(i18n.resolvedLanguage || i18n.language || 'ar').toLowerCase().startsWith('ar') ? 'English' : 'العربية'}
              </span>
            </button>

            {/* Auth Section */}
            {isAuthenticated ? (
              <div className="flex items-center space-x-4 space-x-reverse">
                <div className="flex items-center space-x-2 space-x-reverse text-white/90">
                  <UserCircleIcon className="h-6 w-6" />
                  <span className="font-medium">{user?.full_name}</span>
                  <span className="text-xs bg-amber-500/20 text-amber-300 px-2 py-1 rounded-full border border-amber-500/30">
                    {roleLabelMap[user?.role] || user?.role}
                  </span>
                </div>
                <button
                  onClick={handleLogout}
                  className="flex items-center space-x-2 space-x-reverse text-red-400 hover:text-red-300 transition-colors duration-200 px-3 py-2 rounded-lg hover:bg-red-500/10"
                >
                  <ArrowRightOnRectangleIcon className="h-5 w-5" />
                  <span className="font-medium">{t('nav.logout')}</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center space-x-4 space-x-reverse">
                <Link
                  to="/login"
                  className="text-white/80 hover:text-white font-medium transition-colors duration-200"
                >
                  {t('nav.login')}
                </Link>
                <Link
                  to="/register"
                  className="btn-accent text-sm px-6 py-3"
                >
                  {t('nav.register')}
                </Link>
              </div>
            )}
          </div>

          {/* Mobile menu button */}
          <div className="md:hidden flex items-center gap-2">
            {/* Theme Toggle Mobile */}
            <button
              onClick={toggleTheme}
              className="flex items-center justify-center w-10 h-10 rounded-xl border border-white/20 bg-white/5 hover:bg-white/10 text-white transition-all duration-300"
              title={theme === 'dark' ? t('common.lightMode', 'الوضع الفاتح') : t('common.darkMode', 'الوضع الداكن')}
            >
              {theme === 'dark' ? (
                <SunIcon className="h-5 w-5 text-amber-400" />
              ) : (
                <MoonIcon className="h-5 w-5 text-slate-300" />
              )}
            </button>
            
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="text-white hover:text-amber-400 focus:outline-none transition-colors p-2 rounded-lg hover:bg-white/10"
              aria-label={isMobileMenuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
              aria-expanded={isMobileMenuOpen}
              aria-haspopup="true"
              aria-controls="mobile-menu"
            >
              {isMobileMenuOpen ? (
                <XMarkIcon className="h-6 w-6" aria-hidden="true" />
              ) : (
                <Bars3Icon className="h-6 w-6" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Navigation */}
        {isMobileMenuOpen && (
          <div id="mobile-menu" className="md:hidden">
            <div className="px-4 pt-4 pb-6 space-y-2 premium-glass-dark border border-white/10 rounded-2xl mt-4 shadow-2xl backdrop-blur-3xl">
              {/* Language Toggle Mobile */}
              <button
                onClick={() => {
                  toggleLanguage();
                  setIsMobileMenuOpen(false);
                }}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white mb-4 hover:bg-white/10 transition-all"
              >
                <span className="font-bold flex items-center gap-2">
                  <GlobeAltIcon className="h-5 w-5 text-amber-500" />
                  {t('common.language', 'اللغة')}
                </span>
                <span className="text-sm font-bold tracking-wider bg-white/10 px-2 py-1 rounded-lg">
                  {i18n.language === 'ar' ? 'English' : 'العربية'}
                </span>
              </button>

              {/* Public Navigation Items */}
              {navItems.filter(item => item.public || isAuthenticated).map((item) => (
                <Link
                  key={item.name}
                  to={item.href}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex items-center space-x-3 space-x-reverse text-white/90 hover:text-amber-400 hover:bg-white/5 px-4 py-3 rounded-xl transition-all duration-200"
                >
                  <item.icon className="h-5 w-5" />
                  <span className="font-medium">{item.name}</span>
                </Link>
              ))}

              {/* User Specific Items */}
              {getUserSpecificItems().map((item) => (
                <Link
                  key={item.name}
                  to={item.href}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex items-center space-x-3 space-x-reverse text-white/90 hover:text-amber-400 hover:bg-white/5 px-4 py-3 rounded-xl transition-all duration-200"
                >
                  <item.icon className="h-5 w-5" />
                  <span className="font-medium">{item.name}</span>
                </Link>
              ))}

              {/* Auth Section */}
              {isAuthenticated ? (
                <div className="border-t border-white/10 pt-4 mt-4">
                  <div className="flex items-center space-x-3 space-x-reverse text-white px-4 py-2">
                    <UserCircleIcon className="h-8 w-8 text-amber-500" />
                    <div>
                      <span className="font-bold block text-lg">{user?.full_name}</span>
                      <span className="text-xs text-white/60 uppercase tracking-wider font-bold">
                        {roleLabelMap[user?.role] || user?.role}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center space-x-3 space-x-reverse text-red-400 hover:text-red-300 hover:bg-red-500/10 px-4 py-3 rounded-xl transition-colors duration-200 mt-2"
                  >
                    <ArrowRightOnRectangleIcon className="h-5 w-5" />
                    <span className="font-medium">{t('nav.logout', 'تسجيل الخروج')}</span>
                  </button>
                </div>
              ) : (
                <div className="border-t border-white/10 pt-4 mt-4 space-y-3">
                  <Link
                    to="/login"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="block w-full text-center py-3 px-4 border border-white/20 rounded-xl text-white hover:bg-white/10 transition-all duration-200 font-bold"
                  >
                    {t('nav.login', 'تسجيل الدخول')}
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="block w-full text-center btn-primary py-3 rounded-xl font-bold shadow-lg shadow-amber-500/20"
                  >
                    {t('nav.register', 'إنشاء حساب')}
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </nav>
  );
};

export default Navigation;