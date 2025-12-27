import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../App';
import { useToast } from '../ui/toast';
import { useTranslation } from 'react-i18next';
import axios from '../../config/axios/interceptors';
import {
  UsersIcon,
  BuildingStorefrontIcon,
  ShoppingCartIcon,
  CurrencyDollarIcon,
  TruckIcon,
  ChartBarIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
  ClockIcon,
  ChevronLeftIcon
} from '@heroicons/react/24/outline';

const AdminDashboard = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { toast } = useToast();

  const [stats, setStats] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [pendingVendors, setPendingVendors] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      // جلب الإحصائيات من platform/stats
      const statsResponse = await axios.get('/platform/stats/');

      // محاولة جلب الطلبات الأخيرة
      let orders = [];
      try {
        const ordersResponse = await axios.get('/orders/orders?limit=10');
        orders = ordersResponse.data?.items || ordersResponse.data || [];
      } catch {
        // تجاهل الخطأ إذا لم يكن هناك صلاحية
      }

      // محاولة جلب البائعين المعلقين
      let vendors = [];
      try {
        const vendorsResponse = await axios.get('/stores/stores?status=pending&limit=5');
        vendors = vendorsResponse.data?.items || vendorsResponse.data || [];
      } catch {
        // تجاهل الخطأ إذا لم يكن هناك صلاحية
      }

      setStats(statsResponse.data);
      setRecentOrders(orders);
      setPendingVendors(vendors);
    } catch (error) {
      console.error('Error fetching admin data:', error);
      toast.error(t('toast.error'), t('common.errorLoading'));
    } finally {
      setLoading(false);
    }
  };

  const approveVendor = async (vendorId) => {
    try {
      await axios.post(`/stores/stores/${vendorId}/verify`, {
        is_verified: true
      });

      setPendingVendors(prev => prev.filter(v => v.id !== vendorId));
      toast.success(t('success.success'), t('success.vendorApproved'));
    } catch (error) {
      console.error('Error approving vendor:', error);
      toast.error(t('toast.error'), t('error.vendorApproveError'));
    }
  };

  const getOrderStatusLabel = (status) => {
    return t(`orders.status.${status}`, status);
  };

  const getOrderStatusColor = (status) => {
    const colors = {
      'pending': 'bg-yellow-100 text-yellow-800',
      'confirmed': 'bg-blue-100 text-blue-800',
      'processing': 'bg-purple-100 text-purple-800',
      'shipped': 'bg-indigo-100 text-indigo-800',
      'delivered': 'bg-green-100 text-green-800',
      'completed': 'bg-green-500 text-white',
      'cancelled': 'bg-red-100 text-red-800'
    };
    return colors[status] || 'bg-gray-100 text-gray-800';
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-8">
      {/* Header - Premium Gradient */}
      <div className="relative bg-[#0f172a] overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-blue-600/20 to-purple-600/20 z-0"></div>
        <div className="relative z-10 max-w-7xl mx-auto px-6 py-12">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <h1 className="text-4xl font-black text-white tracking-tight mb-2">{t('dashboard.admin.title')}</h1>
              <p className="text-blue-200/70 font-medium">{t('dashboard.admin.welcome', { name: user?.full_name || t('roles.admin') })}</p>
            </div>
            <div className="flex items-center gap-3 bg-white/5 backdrop-blur-md border border-white/10 p-2 rounded-2xl">
              <div className="h-10 w-10 rounded-xl bg-blue-500/20 flex items-center justify-center">
                <UsersIcon className="h-6 w-6 text-blue-400" />
              </div>
              <div className="pr-2">
                <p className="text-xs text-blue-200/50 uppercase font-black tracking-widest">{t('dashboard.admin.level')}</p>
                <p className="text-sm font-bold text-white">{t('dashboard.admin.role')}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-6">
        {/* Stats Cards - Redesigned */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-10 -mt-8 relative z-20">
          <div className="bg-white rounded-3xl shadow-xl shadow-slate-200/50 p-6 border border-slate-100 hover:-translate-y-1 transition-all duration-300">
            <div className="flex items-center justify-between mb-4">
              <div className="bg-blue-50 p-3 rounded-2xl">
                <UsersIcon className="h-8 w-8 text-blue-600" />
              </div>
              <span className="text-xs font-black text-green-500 bg-green-50 px-2 py-1 rounded-lg">+12%</span>
            </div>
            <p className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-1">{t('dashboard.admin.stats.totalUsers')}</p>
            <p className="text-3xl font-black text-slate-900 leading-none">
              {stats?.total_users || 0}
            </p>
          </div>

          <div className="bg-white rounded-3xl shadow-xl shadow-slate-200/50 p-6 border border-slate-100 hover:-translate-y-1 transition-all duration-300">
            <div className="flex items-center justify-between mb-4">
              <div className="bg-emerald-50 p-3 rounded-2xl">
                <BuildingStorefrontIcon className="h-8 w-8 text-emerald-600" />
              </div>
              <span className="text-xs font-black text-green-500 bg-green-50 px-2 py-1 rounded-lg">+5%</span>
            </div>
            <p className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-1">{t('dashboard.admin.stats.approvedVendors')}</p>
            <p className="text-3xl font-black text-slate-900 leading-none">
              {stats?.total_suppliers || 0}
            </p>
          </div>

          <div className="bg-white rounded-3xl shadow-xl shadow-slate-200/50 p-6 border border-slate-100 hover:-translate-y-1 transition-all duration-300">
            <div className="flex items-center justify-between mb-4">
              <div className="bg-purple-50 p-3 rounded-2xl">
                <ShoppingCartIcon className="h-8 w-8 text-purple-600" />
              </div>
              <span className="text-xs font-black text-amber-500 bg-amber-50 px-2 py-1 rounded-lg">{t('dashboard.admin.stats.new')}</span>
            </div>
            <p className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-1">{t('dashboard.admin.stats.activeProducts')}</p>
            <p className="text-3xl font-black text-slate-900 leading-none">
              {stats?.total_products || 0}
            </p>
          </div>

          <div className="bg-white rounded-3xl shadow-xl shadow-slate-200/50 p-6 border border-slate-100 hover:-translate-y-1 transition-all duration-300">
            <div className="flex items-center justify-between mb-4">
              <div className="bg-amber-50 p-3 rounded-2xl">
                <ChartBarIcon className="h-8 w-8 text-amber-600" />
              </div>
              <span className="text-xs font-black text-blue-500 bg-blue-50 px-2 py-1 rounded-lg">85%</span>
            </div>
            <p className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-1">{t('dashboard.admin.stats.totalPlatformOrders')}</p>
            <p className="text-3xl font-black text-slate-900 leading-none">
              {stats?.total_orders || 0}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Pending Vendors - Redesigned Card */}
          <div className="bg-white rounded-3xl shadow-xl shadow-slate-200/50 overflow-hidden border border-slate-100 h-full">
            <div className="px-6 py-5 border-b border-slate-50 flex justify-between items-center bg-slate-50/50">
              <h2 className="text-xl font-black text-slate-900">{t('dashboard.admin.pendingVendors.title')}</h2>
              <Link
                to="/admin/vendors"
                className="text-sm font-bold text-blue-600 hover:text-blue-800 bg-blue-50 px-3 py-1 rounded-full transition-colors"
              >
                {t('dashboard.admin.pendingVendors.more')}
              </Link>
            </div>

            {pendingVendors.length > 0 ? (
              <div className="divide-y divide-slate-50">
                {pendingVendors.map((vendor) => (
                  <div key={vendor.id} className="p-5 flex justify-between items-center hover:bg-slate-50/50 transition-colors group">
                    <div className="flex items-center gap-4">
                      <div className="h-12 w-12 rounded-2xl bg-slate-100 flex items-center justify-center group-hover:bg-white transition-colors">
                        <BuildingStorefrontIcon className="h-6 w-6 text-slate-400 group-hover:text-blue-600 transition-colors" />
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900">{vendor.name}</h3>
                        <p className="text-xs text-slate-500 font-medium">{vendor.city}</p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => approveVendor(vendor.id)}
                        className="bg-emerald-500 text-white px-4 py-2 rounded-xl text-sm font-bold hover:bg-emerald-600 shadow-lg shadow-emerald-100 transition-all active:scale-95"
                      >
                        {t('dashboard.admin.pendingVendors.approve')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-12 text-center">
                <div className="h-20 w-20 bg-green-50 rounded-full flex items-center justify-center mx-auto mb-4">
                  <CheckCircleIcon className="h-10 w-10 text-green-500" />
                </div>
                <p className="text-slate-500 font-bold text-lg">{t('dashboard.admin.pendingVendors.allCompleted')}</p>
                <p className="text-slate-400 text-sm">{t('dashboard.admin.pendingVendors.noPending')}</p>
              </div>
            )}
          </div>

          {/* Recent Orders */}
          <div className="bg-white rounded-xl shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-200 flex justify-between items-center">
              <h2 className="text-lg font-semibold text-gray-900">{t('dashboard.admin.recentOrders')}</h2>
              <Link
                to="/admin/orders"
                className="text-sm text-blue-600 hover:text-blue-800"
              >
                {t('dashboard.admin.viewAll')}
              </Link>
            </div>

            {recentOrders.length > 0 ? (
              <div className="divide-y divide-gray-200">
                {recentOrders.slice(0, 5).map((order) => (
                  <div key={order.id} className="p-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="font-medium text-gray-900">
                          #{order.order_number || order.id?.slice(0, 8)}
                        </h3>
                        <p className="text-sm text-gray-500">
                          {new Date(order.created_at).toLocaleDateString(t('common.dateLocale') || 'ar-SA')}
                        </p>
                      </div>
                      <div className="text-left">
                        <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${getOrderStatusColor(order.status)}`}>
                          {getOrderStatusLabel(order.status)}
                        </span>
                        <p className="text-sm font-bold text-gray-900 mt-1">
                          {order.total_amount || 0} {t('products.sar')}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center">
                <ClockIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-500">{t('dashboard.customer.noOrders')}</p>
              </div>
            )}
          </div>
        </div>

        {/* Quick Links */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
          <Link
            to="/admin/users"
            className="bg-white rounded-xl shadow-sm p-4 flex items-center justify-between hover:shadow-md transition-shadow"
          >
            <div className="flex items-center gap-3">
              <div className="bg-blue-100 p-2 rounded-lg">
                <UsersIcon className="h-5 w-5 text-blue-600" />
              </div>
              <span className="font-medium text-gray-900">{t('dashboard.admin.quickLinks.users')}</span>
            </div>
            <ChevronLeftIcon className="h-5 w-5 text-gray-400" />
          </Link>

          <Link
            to="/admin/vendors"
            className="bg-white rounded-xl shadow-sm p-4 flex items-center justify-between hover:shadow-md transition-shadow"
          >
            <div className="flex items-center gap-3">
              <div className="bg-green-100 p-2 rounded-lg">
                <BuildingStorefrontIcon className="h-5 w-5 text-green-600" />
              </div>
              <span className="font-medium text-gray-900">{t('dashboard.admin.quickLinks.vendors')}</span>
            </div>
            <ChevronLeftIcon className="h-5 w-5 text-gray-400" />
          </Link>

          <Link
            to="/admin/orders"
            className="bg-white rounded-xl shadow-sm p-4 flex items-center justify-between hover:shadow-md transition-shadow"
          >
            <div className="flex items-center gap-3">
              <div className="bg-purple-100 p-2 rounded-lg">
                <ShoppingCartIcon className="h-5 w-5 text-purple-600" />
              </div>
              <span className="font-medium text-gray-900">{t('dashboard.admin.quickLinks.orders')}</span>
            </div>
            <ChevronLeftIcon className="h-5 w-5 text-gray-400" />
          </Link>

          <Link
            to="/admin/finance"
            className="bg-white rounded-xl shadow-sm p-4 flex items-center justify-between hover:shadow-md transition-shadow"
          >
            <div className="flex items-center gap-3">
              <div className="bg-yellow-100 p-2 rounded-lg">
                <CurrencyDollarIcon className="h-5 w-5 text-yellow-600" />
              </div>
              <span className="font-medium text-gray-900">{t('dashboard.admin.quickLinks.finance')}</span>
            </div>
            <ChevronLeftIcon className="h-5 w-5 text-gray-400" />
          </Link>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
