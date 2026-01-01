/**
 * useNavigation Hook
 * Custom hook for navigation logic and state management
 */

import { useState, useEffect, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../App';
import {
  getNavigationItemsForRole,
  getRoleLabel,
  hasAccessToRoute,
  getAIChatItem,
  FEATURES,
} from './navigation.config';

export const useNavigation = () => {
  const { t, i18n } = useTranslation();
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  
  // State management
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isLanguageOpen, setIsLanguageOpen] = useState(false);
  
  // Auto-close mobile menu on route change
  useEffect(() => {
    setIsMobileMenuOpen(false);
    setIsProfileOpen(false);
    setIsLanguageOpen(false);
  }, [location.pathname]);
  
  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest('.profile-dropdown')) {
        setIsProfileOpen(false);
      }
      if (!event.target.closest('.language-dropdown')) {
        setIsLanguageOpen(false);
      }
    };
    
    if (isProfileOpen || isLanguageOpen) {
      document.addEventListener('click', handleClickOutside);
      return () => document.removeEventListener('click', handleClickOutside);
    }
  }, [isProfileOpen, isLanguageOpen]);
  
  // Handle logout
  const handleLogout = useCallback(() => {
    logout();
    navigate('/');
    setIsMobileMenuOpen(false);
  }, [logout, navigate]);
  
  // Toggle language
  const toggleLanguage = useCallback(() => {
    const current = i18n.resolvedLanguage || i18n.language || 'ar';
    const isArabic = String(current).toLowerCase().startsWith('ar');
    const newLang = isArabic ? 'en' : 'ar';
    i18n.changeLanguage(newLang);
    document.documentElement.lang = newLang;
    document.documentElement.dir = newLang === 'ar' ? 'rtl' : 'ltr';
  }, [i18n]);
  
  // Get navigation items based on user role
  const navigationItems = getNavigationItemsForRole(user?.role, t);
  
  // Get AI Chat item if enabled
  const aiChatItem = FEATURES.AI_CHAT ? getAIChatItem(t) : null;
  
  // Get role label
  const roleLabel = user ? getRoleLabel(user.role, t) : '';
  
  // Check route access
  const checkRouteAccess = useCallback((route) => {
    return hasAccessToRoute(user, route);
  }, [user]);
  
  // Get current language info
  const currentLanguage = i18n.resolvedLanguage || i18n.language || 'ar';
  const isRTL = currentLanguage.startsWith('ar');
  
  return {
    // State
    isMobileMenuOpen,
    isProfileOpen,
    isLanguageOpen,
    
    // State setters
    setIsMobileMenuOpen,
    setIsProfileOpen,
    setIsLanguageOpen,
    
    // Actions
    handleLogout,
    toggleLanguage,
    checkRouteAccess,
    
    // Data
    navigationItems,
    aiChatItem,
    roleLabel,
    currentLanguage,
    isRTL,
    
    // Auth data
    isAuthenticated,
    user,
    
    // Router
    location,
    navigate,
    
    // i18n
    t,
    i18n,
  };
};