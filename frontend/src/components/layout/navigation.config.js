/**
 * Navigation Configuration
 * Centralized navigation items and role-based access
 */

import {
  HomeIcon,
  BuildingStorefrontIcon,
  UserGroupIcon,
  ShoppingCartIcon,
  Cog6ToothIcon,
  ClipboardDocumentListIcon,
  DocumentTextIcon,
  SparklesIcon,
  UsersIcon,
} from '@heroicons/react/24/outline';

// Feature flags configuration
export const FEATURES = {
  AI_CHAT: process.env.REACT_APP_FEATURE_AI_CHAT !== 'false',
  TENDERS: process.env.REACT_APP_FEATURE_TENDERS !== 'false',
  ADVANCED_SEARCH: process.env.REACT_APP_FEATURE_ADVANCED_SEARCH !== 'false',
  NOTIFICATIONS: process.env.REACT_APP_FEATURE_NOTIFICATIONS !== 'false',
};

// Public navigation items
export const getPublicNavItems = (t) => [
  { 
    name: t('nav.home'), 
    href: '/', 
    icon: HomeIcon, 
    public: true,
    enabled: true,
  },
  { 
    name: t('nav.products'), 
    href: '/products', 
    icon: BuildingStorefrontIcon, 
    public: true,
    enabled: true,
  },
  { 
    name: t('nav.suppliers'), 
    href: '/suppliers', 
    icon: UserGroupIcon, 
    public: true,
    enabled: true,
  },
];

// Customer navigation items
export const getCustomerNavItems = (t) => [
  { 
    name: t('nav.dashboard'), 
    href: '/customer/dashboard', 
    icon: Cog6ToothIcon,
    enabled: true,
  },
  { 
    name: t('nav.cart'), 
    href: '/cart', 
    icon: ShoppingCartIcon,
    enabled: true,
  },
  { 
    name: t('nav.orders'), 
    href: '/orders', 
    icon: ClipboardDocumentListIcon,
    enabled: true,
  },
  { 
    name: t('tenders.myTenders.title'), 
    href: '/tenders/my', 
    icon: DocumentTextIcon,
    enabled: FEATURES.TENDERS,
  },
].filter(item => item.enabled);

// Supplier/Vendor navigation items
export const getSupplierNavItems = (t) => [
  { 
    name: t('nav.dashboard'), 
    href: '/supplier/dashboard', 
    icon: Cog6ToothIcon,
    enabled: true,
  },
  { 
    name: t('tenders.opportunities.title'), 
    href: '/tenders/opportunities', 
    icon: DocumentTextIcon,
    enabled: FEATURES.TENDERS,
  },
  { 
    name: t('tenders.myProposals.title'), 
    href: '/tenders/my-proposals', 
    icon: DocumentTextIcon,
    enabled: FEATURES.TENDERS,
  },
  { 
    name: t('nav.orders'), 
    href: '/orders', 
    icon: ClipboardDocumentListIcon,
    enabled: true,
  },
].filter(item => item.enabled);

// Driver navigation items
export const getDriverNavItems = (t) => [
  { 
    name: t('nav.dashboard'), 
    href: '/driver/dashboard', 
    icon: Cog6ToothIcon,
    enabled: true,
  },
  { 
    name: t('nav.deliveryHistory'), 
    href: '/driver/history', 
    icon: ClipboardDocumentListIcon,
    enabled: true,
  },
];

// Admin navigation items
export const getAdminNavItems = (t) => [
  { 
    name: t('nav.dashboard'), 
    href: '/admin/dashboard', 
    icon: Cog6ToothIcon,
    enabled: true,
  },
  { 
    name: t('nav.users'), 
    href: '/admin/users', 
    icon: UsersIcon,
    enabled: true,
  },
  { 
    name: t('nav.vendors'), 
    href: '/admin/vendors', 
    icon: UserGroupIcon,
    enabled: true,
  },
];

// AI Chat feature
export const getAIChatItem = (t) => ({
  name: t('nav.aiAdvisor'),
  href: '/chat',
  icon: SparklesIcon,
  enabled: FEATURES.AI_CHAT,
  highlight: true, // Special styling for AI feature
});

// Role-based navigation getter
export const getNavigationItemsForRole = (role, t) => {
  const baseItems = getPublicNavItems(t);
  
  switch (role) {
    case 'customer':
      return [...baseItems, ...getCustomerNavItems(t)];
    
    case 'supplier':
    case 'vendor':
      return [...baseItems, ...getSupplierNavItems(t)];
    
    case 'driver':
      return [...baseItems, ...getDriverNavItems(t)];
    
    case 'admin':
      return [...baseItems, ...getAdminNavItems(t)];
    
    default:
      return baseItems;
  }
};

// Role labels mapping
export const getRoleLabel = (role, t) => {
  const roleMap = {
    customer: t('roles.customer'),
    supplier: t('roles.supplier'),
    vendor: t('roles.supplier'), // vendor = supplier
    driver: t('roles.driver'),
    admin: t('roles.admin'),
  };
  
  return roleMap[role] || role;
};

// Check if user has access to route
export const hasAccessToRoute = (user, route) => {
  if (!user) return false;
  
  const roleRoutes = {
    customer: ['/customer', '/cart', '/orders', '/tenders/my'],
    supplier: ['/supplier', '/orders', '/tenders/opportunities', '/tenders/my-proposals'],
    vendor: ['/supplier', '/orders', '/tenders/opportunities', '/tenders/my-proposals'],
    driver: ['/driver'],
    admin: ['/admin'],
  };
  
  const userRoutes = roleRoutes[user.role] || [];
  return userRoutes.some(r => route.startsWith(r));
};