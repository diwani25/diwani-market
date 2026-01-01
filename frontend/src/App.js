import React, { createContext, useContext, useReducer, useEffect, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import './App.css';

// Import Axios with Interceptors (Centralized Error Handling & Token Refresh)
import axios from './config/axios/interceptors';
import i18n from './i18n'; // Import i18n for dynamic language management

// Toast Provider (Safe to import statically as it doesn't depend on App.js)
import { ToastProvider } from './components/ui/toast';
// Error Boundary for catching React errors
import ErrorBoundary from './components/ErrorBoundary';
// Theme Provider for Dark Mode
import { ThemeProvider } from './contexts/ThemeContext';

// Loading Component for Suspense
const PageLoader = () => (
  <div className="min-h-screen flex items-center justify-center bg-gray-50">
    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div>
  </div>
);

// Lazy Load Components to fix Circular Dependencies with useAuth
// App -> Component -> App (useAuth) cycle is broken because import is deferred.
const HomePage = React.lazy(() => import('./components/HomePage'));
const LoginPage = React.lazy(() => import('./components/auth/LoginPage'));
const RegisterPage = React.lazy(() => import('./components/auth/RegisterPage'));
const ForgotPasswordPage = React.lazy(() => import('./components/auth/ForgotPasswordPage'));

// Customer Dashboards
const CustomerDashboard = React.lazy(() => import('./components/customer/CustomerDashboard'));
const CartPage = React.lazy(() => import('./components/cart/CartPage'));
const CheckoutPage = React.lazy(() => import('./components/checkout/CheckoutPage'));
const OrdersPage = React.lazy(() => import('./components/orders/OrdersPage'));

// Supplier/Vendor Dashboards
const SupplierDashboard = React.lazy(() => import('./components/supplier/SupplierDashboard'));
const VendorDashboard = React.lazy(() => import('./components/dashboards/vendor/VendorDashboard'));
const SuppliersPage = React.lazy(() => import('./components/suppliers/SuppliersPage'));

// Driver Dashboard
const DriverDashboard = React.lazy(() => import('./components/driver/DriverDashboard'));

// Admin Dashboard
const AdminDashboard = React.lazy(() => import('./components/admin/AdminDashboard'));
const AdminUsersPage = React.lazy(() => import('./components/admin/AdminUsersPage'));
const AdminVendorsPage = React.lazy(() => import('./components/admin/AdminVendorsPage'));
const AdminOrdersPage = React.lazy(() => import('./components/admin/AdminOrdersPage'));

// Products & Tenders
const ProductCatalog = React.lazy(() => import('./components/product/ProductCatalog'));
const ProductDetail = React.lazy(() => import('./components/product/ProductDetail'));
const ChatPage = React.lazy(() => import('./components/chat/ChatPage'));

// Pages
const TermsPage = React.lazy(() => import('./components/pages/TermsPage'));
const PrivacyPage = React.lazy(() => import('./components/pages/PrivacyPage'));

// Layout
const Navigation = React.lazy(() => import('./components/layout/Navigation'));

// Tenders Pages
const CreateTenderPage = React.lazy(() => import('./components/tenders/CreateTenderPage'));
const MyTendersPage = React.lazy(() => import('./components/tenders/MyTendersPage'));
const TenderDetailPage = React.lazy(() => import('./components/tenders/TenderDetailPage'));
const OpportunitiesPage = React.lazy(() => import('./components/tenders/OpportunitiesPage'));
const MyProposalsPage = React.lazy(() => import('./components/tenders/MyProposalsPage'));


// Auth Context
export const AuthContext = createContext();

const authReducer = (state, action) => {
  switch (action.type) {
    case 'LOGIN_SUCCESS':
      localStorage.setItem('token', action.payload.access_token);
      localStorage.setItem('user', JSON.stringify(action.payload.user));
      axios.defaults.headers.common['Authorization'] = `Bearer ${action.payload.access_token}`;
      return {
        ...state,
        isAuthenticated: true,
        user: action.payload.user,
        token: action.payload.access_token,
        loading: false
      };
    case 'LOGOUT':
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      delete axios.defaults.headers.common['Authorization'];
      return {
        ...state,
        isAuthenticated: false,
        user: null,
        token: null,
        loading: false
      };
    case 'SET_LOADING':
      return {
        ...state,
        loading: action.payload
      };
    case 'LOAD_USER':
      try {
        const token = localStorage.getItem('token');
        const user = localStorage.getItem('user');
        if (token && user) {
          axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
          return {
            ...state,
            isAuthenticated: true,
            user: JSON.parse(user),
            token: token,
            loading: false
          };
        }
      } catch (e) {
        console.error("Error loading user from local storage", e);
        // Fallback to logged out state if parsing fails
        localStorage.removeItem('token');
        localStorage.removeItem('user');
      }
      return {
        ...state,
        loading: false
      };
    default:
      return state;
  }
};

export const AuthProvider = ({ children }) => {
  const [state, dispatch] = useReducer(authReducer, {
    isAuthenticated: false,
    user: null,
    token: null,
    loading: true
  });

  useEffect(() => {
    dispatch({ type: 'LOAD_USER' });
  }, []);

  const login = async (authData) => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true });
      // إذا كانت البيانات تحتوي على token مباشرة (من صفحة تسجيل الدخول الجديدة)
      if (authData.access_token) {
        dispatch({ type: 'LOGIN_SUCCESS', payload: authData });
        return { success: true };
      }
      // للتوافق مع الطريقة القديمة (إذا احتجنا)
      const response = await axios.post('/users/auth/login', authData);
      dispatch({ type: 'LOGIN_SUCCESS', payload: response.data });
      return { success: true };
    } catch (error) {
      // console.error("Login Error:", error);
      dispatch({ type: 'SET_LOADING', payload: false });
      return {
        success: false,
        error: error.response?.data?.detail || 'حدث خطأ في تسجيل الدخول'
      };
    }
  };

  const register = async (userData) => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true });
      // Note: Registration is now handled directly in RegisterPage with phone+OTP
      // This is kept for legacy compatibility
      const response = await axios.post('/users/auth/register/customer', userData);
      dispatch({ type: 'LOGIN_SUCCESS', payload: response.data });
      return { success: true };
    } catch (error) {
      // console.error("Register Error:", error);
      dispatch({ type: 'SET_LOADING', payload: false });
      return {
        success: false,
        error: error.response?.data?.detail || 'حدث خطأ في التسجيل'
      };
    }
  };

  const logout = () => {
    dispatch({ type: 'LOGOUT' });
  };

  return (
    <AuthContext.Provider value={{
      ...state,
      login,
      register,
      logout
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};

// Protected Route Component
const ProtectedRoute = ({ children, allowedRoles = [] }) => {
  const { isAuthenticated, user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  return children;
};

// Component to redirect to appropriate dashboard
const DashboardRedirect = () => {
  const { user } = useAuth();

  if (user.role === 'admin') {
    return <Navigate to="/admin/dashboard" replace />;
  } else if (user.role === 'customer') {
    return <Navigate to="/customer/dashboard" replace />;
  } else if (user.role === 'supplier' || user.role === 'vendor') {
    return <Navigate to="/supplier/dashboard" replace />;
  } else if (user.role === 'driver') {
    return <Navigate to="/driver/dashboard" replace />;
  } else {
    return <Navigate to="/" replace />;
  }
};

function App() {
  // Dynamically update document direction based on language
  useEffect(() => {
    const updateDirection = (lng) => {
      const dir = lng === 'ar' ? 'rtl' : 'ltr';
      document.documentElement.dir = dir;
      document.documentElement.lang = lng;
      document.body.dir = dir;
    };

    // Set initial direction
    updateDirection(i18n.language);

    // Listen for language changes
    i18n.on('languageChanged', updateDirection);

    return () => {
      i18n.off('languageChanged', updateDirection);
    };
  }, []);
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <div className="App min-h-screen bg-gray-50 dark:bg-slate-900">
          <BrowserRouter>
            <AuthProvider>
              <ToastProvider>
                <Suspense fallback={<PageLoader />}>
              <div className="flex flex-col min-h-screen">
                <Navigation />
                <main className="flex-1">
                  <Routes>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/register" element={<RegisterPage />} />
                    <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                    <Route path="/terms" element={<TermsPage />} />
                    <Route path="/privacy" element={<PrivacyPage />} />
                    <Route path="/products" element={<ProductCatalog />} />
                    <Route path="/products/:id" element={<ProductDetail />} />
                    <Route path="/suppliers" element={<SuppliersPage />} />

                    {/* Customer Routes */}
                    <Route path="/customer/dashboard" element={
                      <ProtectedRoute allowedRoles={['customer']}>
                        <CustomerDashboard />
                      </ProtectedRoute>
                    } />
                    <Route path="/cart" element={
                      <ProtectedRoute allowedRoles={['customer']}>
                        <CartPage />
                      </ProtectedRoute>
                    } />
                    <Route path="/checkout" element={
                      <ProtectedRoute allowedRoles={['customer']}>
                        <CheckoutPage />
                      </ProtectedRoute>
                    } />
                    <Route path="/orders" element={
                      <ProtectedRoute allowedRoles={['customer', 'supplier']}>
                        <OrdersPage />
                      </ProtectedRoute>
                    } />

                    {/* Tenders Routes - Customer */}
                    <Route path="/tenders/create" element={
                      <ProtectedRoute allowedRoles={['customer']}>
                        <CreateTenderPage />
                      </ProtectedRoute>
                    } />
                    <Route path="/tenders/my" element={
                      <ProtectedRoute allowedRoles={['customer']}>
                        <MyTendersPage />
                      </ProtectedRoute>
                    } />
                    <Route path="/tenders/:id" element={
                      <ProtectedRoute allowedRoles={['customer', 'supplier', 'vendor']}>
                        <TenderDetailPage />
                      </ProtectedRoute>
                    } />

                    {/* Tenders Routes - Supplier */}
                    <Route path="/tenders/opportunities" element={
                      <ProtectedRoute allowedRoles={['supplier', 'vendor']}>
                        <OpportunitiesPage />
                      </ProtectedRoute>
                    } />
                    <Route path="/tenders/my-proposals" element={
                      <ProtectedRoute allowedRoles={['supplier', 'vendor']}>
                        <MyProposalsPage />
                      </ProtectedRoute>
                    } />

                    {/* Supplier/Vendor Routes */}
                    <Route path="/supplier/dashboard" element={
                      <ProtectedRoute allowedRoles={['supplier', 'vendor']}>
                        <VendorDashboard />
                      </ProtectedRoute>
                    } />
                    <Route path="/vendor/dashboard" element={
                      <ProtectedRoute allowedRoles={['supplier', 'vendor']}>
                        <VendorDashboard />
                      </ProtectedRoute>
                    } />

                    {/* Driver Routes */}
                    <Route path="/driver/dashboard" element={
                      <ProtectedRoute allowedRoles={['driver']}>
                        <DriverDashboard />
                      </ProtectedRoute>
                    } />
                    <Route path="/driver/history" element={
                      <ProtectedRoute allowedRoles={['driver']}>
                        <DriverDashboard />
                      </ProtectedRoute>
                    } />
                    <Route path="/driver/earnings" element={
                      <ProtectedRoute allowedRoles={['driver']}>
                        <DriverDashboard />
                      </ProtectedRoute>
                    } />

                    {/* Admin Routes */}
                    <Route path="/admin/dashboard" element={
                      <ProtectedRoute allowedRoles={['admin']}>
                        <AdminDashboard />
                      </ProtectedRoute>
                    } />
                    <Route path="/admin/users" element={
                      <ProtectedRoute allowedRoles={['admin']}>
                        <AdminUsersPage />
                      </ProtectedRoute>
                    } />
                    <Route path="/admin/vendors" element={
                      <ProtectedRoute allowedRoles={['admin']}>
                        <AdminVendorsPage />
                      </ProtectedRoute>
                    } />
                    <Route path="/admin/orders" element={
                      <ProtectedRoute allowedRoles={['admin']}>
                        <AdminOrdersPage />
                      </ProtectedRoute>
                    } />
                    <Route path="/admin/finance" element={
                      <ProtectedRoute allowedRoles={['admin']}>
                        <AdminDashboard />
                      </ProtectedRoute>
                    } />

                    {/* Chat */}
                    <Route path="/chat" element={
                      <ProtectedRoute>
                        <ChatPage />
                      </ProtectedRoute>
                    } />
                    <Route path="/chat/:conversationId" element={
                      <ProtectedRoute>
                        <ChatPage />
                      </ProtectedRoute>
                    } />

                    {/* Redirect based on user role */}
                    <Route path="/dashboard" element={
                      <ProtectedRoute>
                        <DashboardRedirect />
                      </ProtectedRoute>
                    } />

                  </Routes>
                </main>
              </div>
            </Suspense>
                </ToastProvider>
              </AuthProvider>
            </BrowserRouter>
          </div>
        </ThemeProvider>
      </ErrorBoundary>
  );
}

export default App;