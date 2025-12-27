import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../App';
import LanguageSwitcher from '../ui/LanguageSwitcher';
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
  DocumentTextIcon
} from '@heroicons/react/24/outline';

const Navigation = () => {
  const { t, i18n } = useTranslation();
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/');
    setIsMobileMenuOpen(false);
  };

  const navItems = [
    { name: t('nav.home'), href: '/', icon: HomeIcon, public: true },
    { name: t('nav.products'), href: '/products', icon: BuildingStorefrontIcon, public: true },
    { name: t('nav.suppliers'), href: '/suppliers', icon: UserGroupIcon, public: true },
  ];

  const customerItems = [
    { name: t('nav.dashboard'), href: '/customer/dashboard', icon: Cog6ToothIcon },
    { name: 'السلة', href: '/cart', icon: ShoppingCartIcon },
    { name: 'الطلبات', href: '/orders', icon: ClipboardDocumentListIcon },
    { name: 'المناقصات', href: '/tenders/my', icon: DocumentTextIcon },
    { name: 'المحادثات', href: '/chat', icon: ChatBubbleLeftRightIcon },
  ];

  const supplierItems = [
    { name: t('nav.dashboard'), href: '/supplier/dashboard', icon: Cog6ToothIcon },
    { name: 'الفرص التجارية', href: '/tenders/opportunities', icon: DocumentTextIcon },
    { name: 'عروضي', href: '/tenders/my-proposals', icon: DocumentTextIcon },
    { name: 'الطلبات', href: '/orders', icon: ClipboardDocumentListIcon },
    { name: 'المحادثات', href: '/chat', icon: ChatBubbleLeftRightIcon },
  ];

  const driverItems = [
    { name: t('nav.dashboard'), href: '/driver/dashboard', icon: Cog6ToothIcon },
    { name: 'سجل التوصيلات', href: '/driver/history', icon: ClipboardDocumentListIcon },
    { name: 'المحادثات', href: '/chat', icon: ChatBubbleLeftRightIcon },
  ];

  const adminItems = [
    { name: t('nav.dashboard'), href: '/admin/dashboard', icon: Cog6ToothIcon },
    { name: 'المستخدمين', href: '/admin/users', icon: UserGroupIcon },
    { name: 'البائعين', href: '/admin/vendors', icon: BuildingStorefrontIcon },
    { name: 'الطلبات', href: '/admin/orders', icon: ClipboardDocumentListIcon },
  ];

  const getUserSpecificItems = () => {
    if (!isAuthenticated) return [];
    if (user?.user_type === 'admin') return adminItems;
    if (user?.user_type === 'customer') return customerItems;
    if (user?.user_type === 'supplier' || user?.user_type === 'vendor') return supplierItems;
    if (user?.user_type === 'driver') return driverItems;
    return [];
  };

  const getRoleName = (role) => {
    const roles = {
      customer: t('roles.customer'),
      supplier: t('roles.supplier'),
      vendor: t('roles.vendor'),
      driver: t('roles.driver'),
      admin: t('roles.admin'),
    };
    return roles[role] || role;
  };

  return (
    <nav className="fixed top-0 w-full z-50 premium-glass-dark border-b border-white/5 rtl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-20">
          {/* Logo Section */}
          <Link to="/" className="flex items-center gap-4 group">
            <div className="h-12 w-12 bg-gradient-to-br from-amber-500 to-orange-600 rounded-2xl flex items-center justify-center shadow-lg shadow-orange-500/20 transform group-hover:rotate-6 transition-transform">
              <span className="text-white font-black text-2xl">د</span>
            </div>
            <div className="text-right">
              <h1 className="text-2xl font-black premium-gradient-text tracking-tighter">ديـوانـي</h1>
              <p className="text-[10px] text-gray-400 uppercase tracking-widest font-bold">Building Future</p>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-2">
            {navItems.filter(item => item.public || isAuthenticated).map((item) => (
              <Link
                key={item.href}
                to={item.href}
                className="flex items-center gap-2 text-gray-300 hover:text-amber-500 transition-all px-4 py-2 rounded-xl hover:bg-white/5 font-medium"
              >
                <item.icon className="h-5 w-5 opacity-70" />
                <span>{item.name}</span>
              </Link>
            ))}

            <div className="h-6 w-[1px] bg-white/10 mx-2"></div>
            <LanguageSwitcher />

            {isAuthenticated ? (
              <div className="flex items-center gap-4 mr-4">
                <div className="flex items-center gap-3 bg-white/5 px-4 py-2 rounded-2xl border border-white/10">
                  <UserCircleIcon className="h-6 w-6 text-amber-500" />
                  <div className="text-right">
                    <span className="text-xs text-gray-400 block font-bold">{getRoleName(user?.user_type)}</span>
                    <span className="text-white font-bold text-sm leading-none">{user?.first_name}</span>
                  </div>
                </div>
                <button
                  onClick={handleLogout}
                  className="bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white transition-all p-2.5 rounded-xl border border-red-500/20 hover:border-red-500"
                  title={t('nav.logout')}
                >
                  <ArrowRightOnRectangleIcon className="h-5 w-5" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-3 mr-4">
                <Link
                  to="/login"
                  className="text-gray-300 hover:text-white font-bold px-4 py-2 transition-colors"
                >
                  {t('nav.login')}
                </Link>
                <Link
                  to="/register"
                  className="btn-primary py-2 px-6"
                >
                  {t('nav.register')}
                </Link>
              </div>
            )}
          </div>

          {/* Mobile menu button */}
          <div className="md:hidden flex items-center space-x-2 space-x-reverse">
            <LanguageSwitcher />
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="text-gray-700 hover:text-gray-900 focus:outline-none p-2 rounded-xl hover:bg-gray-100"
            >
              {isMobileMenuOpen ? (
                <XMarkIcon className="h-6 w-6" />
              ) : (
                <Bars3Icon className="h-6 w-6" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Navigation */}
        {isMobileMenuOpen && (
          <div className="md:hidden pb-4">
            <div className="px-2 pt-2 pb-3 space-y-1 bg-gray-50 rounded-2xl mt-2">
              {navItems.filter(item => item.public || isAuthenticated).map((item) => (
                <Link
                  key={item.href}
                  to={item.href}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex items-center space-x-3 space-x-reverse text-gray-700 hover:text-amber-600 hover:bg-white px-4 py-3 rounded-xl transition-colors duration-200"
                >
                  <item.icon className="h-5 w-5" />
                  <span className="font-semibold">{item.name}</span>
                </Link>
              ))}

              {getUserSpecificItems().map((item) => (
                <Link
                  key={item.href}
                  to={item.href}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex items-center space-x-3 space-x-reverse text-gray-700 hover:text-amber-600 hover:bg-white px-4 py-3 rounded-xl transition-colors duration-200"
                >
                  <item.icon className="h-5 w-5" />
                  <span className="font-semibold">{item.name}</span>
                </Link>
              ))}

              {isAuthenticated ? (
                <div className="border-t border-gray-200 pt-4 mt-4">
                  <div className="flex items-center space-x-3 space-x-reverse text-gray-700 px-4 py-2">
                    <UserCircleIcon className="h-6 w-6 text-amber-600" />
                    <div>
                      <span className="font-semibold block">{user?.first_name} {user?.last_name}</span>
                      <span className="text-xs text-gray-500">{getRoleName(user?.user_type)}</span>
                    </div>
                  </div>
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center space-x-3 space-x-reverse text-red-600 hover:text-red-700 hover:bg-red-50 px-4 py-3 rounded-xl transition-colors duration-200 mt-2"
                  >
                    <ArrowRightOnRectangleIcon className="h-5 w-5" />
                    <span className="font-semibold">{t('nav.logout')}</span>
                  </button>
                </div>
              ) : (
                <div className="border-t border-gray-200 pt-4 mt-4 space-y-2 px-2">
                  <Link
                    to="/login"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="block w-full text-center py-3 px-4 border-2 border-gray-200 rounded-xl text-gray-700 font-semibold hover:bg-gray-50 transition-colors duration-200"
                  >
                    {t('nav.login')}
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="block w-full text-center py-3 px-4 bg-gradient-to-r from-amber-500 via-orange-500 to-red-500 text-white rounded-xl font-bold shadow-lg"
                  >
                    {t('nav.register')}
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
