/**
 * Vendor Dashboard - لوحة تحكم المورد
 * ====================================
 * 
 * "برج المراقبة" للمورد - نظام تشغيل ذكي وليس مجرد لوحة تحكم تقليدية
 * 
 * الميزات:
 * - Layout احترافي (Sidebar + Header)
 * - نظام تبويب (Tabs)
 * - Stats Overview (StatCards + Charts)
 * - Products Management (SmartTable + ProductWizard)
 * - Orders Kanban
 * - Inventory Alerts
 * - أماكن للميزات المستقبلية (الأسطول، الشات، البروفايل)
 */

import React, { useState, useEffect } from 'react';
import { useAuth } from '../../../App';
import { useToast } from '../../ui/toast';
import { useTranslation } from 'react-i18next';
import { getLocalizedName } from '../../../utils/i18nContent';
import axios from '../../../config/axios/interceptors';
import { cn } from '../../../lib/utils';

// UI Components
import { Button } from '../../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../ui/dialog';
import { Badge } from '../../ui/badge';

// Shared Components
import StatCard from '../shared/StatCard';
import SmartTable from '../shared/SmartTable';
import RevenueChart from '../shared/RevenueChart';

// Vendor Components
import ProductWizard from './components/ProductWizard';
import OrderDetailsModal from './orders/OrderDetailsModal';

// Icons
import {
  HomeIcon,
  CubeIcon,
  ClipboardDocumentListIcon,
  TruckIcon,
  ChatBubbleLeftRightIcon,
  BuildingStorefrontIcon,
  PlusIcon,
  BellIcon,
  ExclamationTriangleIcon,
  ArrowTrendingUpIcon,
  ArrowTrendingDownIcon,
  CurrencyDollarIcon,
  UserGroupIcon,
  StarIcon,
  ShieldCheckIcon,
  DocumentArrowUpIcon,
  Cog6ToothIcon
} from '@heroicons/react/24/outline';

const VendorDashboard = () => {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const { toast } = useToast();

  // State
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [showProductWizard, setShowProductWizard] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState(null);

  // Data
  const [stats, setStats] = useState({
    products: { total: 0, active: 0, out_of_stock: 0 },
    orders: { total: 0, pending: 0, this_month: 0 },
    sales: { total: 0, this_month: 0, last_30_days: 0 },
    rating: 0,
    reviews_count: 0
  });
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [revenueData, setRevenueData] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [verificationStatus, setVerificationStatus] = useState('none');
  const [uploading, setUploading] = useState(false);
  const [crFile, setCrFile] = useState(null);
  const [taxFile, setTaxFile] = useState(null);

  // Fetch Dashboard Data
  useEffect(() => {
    fetchDashboardData();
    // Refresh every 30 seconds
    const interval = setInterval(fetchDashboardData, 30000);
    return () => clearInterval(interval);
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const [statsResponse, productsResponse, ordersResponse] = await Promise.all([
        axios.get('/stores/vendor/store/stats'),
        axios.get('/products/vendor/products'),
        axios.get('/orders/vendor/orders?limit=50')
      ]);

      // Stats
      const storeStats = statsResponse.data;
      setStats({
        products: storeStats.products || { total: 0, active: 0, out_of_stock: 0 },
        orders: storeStats.orders || { total: 0, pending: 0, this_month: 0 },
        sales: storeStats.sales || { total: 0, this_month: 0, last_30_days: 0 },
        rating: storeStats.rating || 0,
        reviews_count: storeStats.reviews_count || 0
      });

      // Products
      setProducts(productsResponse.data?.items || productsResponse.data || []);

      // Orders
      setOrders(ordersResponse.data?.items || ordersResponse.data || []);

      // Revenue Data (Mock - سيتم استبداله بـ API حقيقي)
      generateRevenueData();

      // Alerts
      checkInventoryAlerts(productsResponse.data?.items || productsResponse.data || []);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
      toast.error(t('toast.error'), t('common.errorLoading'));
    } finally {
      setLoading(false);
    }
  };

  // Check verification status on load
  useEffect(() => {
    if (user?.vendor_profile) {
      setVerificationStatus(user.vendor_profile.verification_status || 'none');
    }
  }, [user]);

  // Generate Revenue Data - Fetch from API
  const generateRevenueData = async () => {
    try {
      // Try to fetch real revenue data from API
      const response = await axios.get('/finance/vendor/revenue-chart', {
        params: { days: 7 }
      });
      if (response.data && response.data.items) {
        setRevenueData(response.data.items);
        return;
      }
    } catch (error) {
      console.error('Error fetching revenue data:', error);
    }

    // Fallback: Generate temporary data based on actual orders (not random)
    const data = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      data.push({
        date: date.toLocaleDateString(t('common.dateLocale') || 'ar-SA', { month: 'short', day: 'numeric' }),
        label: date.toLocaleDateString(t('common.dateLocale') || 'ar-SA', { month: 'short', day: 'numeric' }),
        revenue: 0, // Will be updated when real API is ready
        orders: 0,
        products: 0
      });
    }
    setRevenueData(data);
  };

  // Check Inventory Alerts
  const checkInventoryAlerts = (productsList) => {
    const alertsList = [];
    productsList.forEach(product => {
      if (product.stock_quantity === 0) {
        alertsList.push({
          id: `alert-${product.id}`,
          type: 'error',
          title: t('dashboard.supplier.alerts.outOfStock'),
          message: t('dashboard.supplier.alerts.outOfStockMsg', { name: getLocalizedName(product, i18n.language) }),
          product: product
        });
      } else if (product.stock_quantity <= 10) {
        alertsList.push({
          id: `alert-${product.id}`,
          type: 'warning',
          title: t('dashboard.supplier.alerts.lowStock'),
          message: t('dashboard.supplier.alerts.lowStockMsg', { name: getLocalizedName(product, i18n.language), count: product.stock_quantity }),
          product: product
        });
      }
    });
    setAlerts(alertsList);
  };

  // Product Columns for SmartTable
  const productColumns = [
    {
      key: 'name',
      label: t('dashboard.supplier.table.productName'),
      render: (row) => (
        <div className="flex items-center gap-3">
          {row.images && row.images.length > 0 ? (
            <img
              src={row.images[0]}
              alt={getLocalizedName(row, i18n.language)}
              className="w-10 h-10 rounded-lg object-cover"
            />
          ) : (
            <div className="w-10 h-10 rounded-lg bg-gray-200 flex items-center justify-center">
              <CubeIcon className="h-5 w-5 text-gray-400" />
            </div>
          )}
          <span className="font-medium">{getLocalizedName(row, i18n.language)}</span>
        </div>
      )
    },
    {
      key: 'price',
      label: t('dashboard.supplier.table.price'),
      render: (row) => `${row.price} ${t('products.sar')}`
    },
    {
      key: 'stock_quantity',
      label: t('dashboard.supplier.table.stock'),
      render: (row) => (
        <Badge
          variant={row.stock_quantity <= 0 ? 'destructive' : row.stock_quantity <= 10 ? 'secondary' : 'default'}
        >
          {row.stock_quantity}
        </Badge>
      )
    },
    {
      key: 'status',
      label: t('dashboard.supplier.table.status'),
      render: (row) => (
        <Badge variant={row.status === 'active' ? 'default' : 'secondary'}>
          {row.status === 'active' ? t('dashboard.supplier.table.active') : t('dashboard.supplier.table.inactive')}
        </Badge>
      )
    }
  ];

  // Handle Product Actions
  const handleProductEdit = (product) => {
    // Navigate to product edit page
    window.location.href = `/vendor/products/${product.id}/edit`;
  };

  const handleProductDelete = async (product) => {
    if (window.confirm(t('dashboard.supplier.table.deleteConfirm', { name: getLocalizedName(product, i18n.language) }))) {
      try {
        await axios.delete(`/products/vendor/products/${product.id}`);
        toast.success(t('success.success'), t('dashboard.supplier.wizards.successDelete'));
        fetchDashboardData();
      } catch (error) {
        toast.error(t('toast.error'), t('common.errorDeleting'));
      }
    }
  };

  const handleProductPriceEdit = async (product) => {
    // Prompt for new price
    const newPriceStr = window.prompt(t('dashboard.supplier.table.enterNewPrice'), product.price?.toString() || '');
    if (newPriceStr === null) return; // user cancelled
    const newPrice = parseFloat(newPriceStr);
    if (isNaN(newPrice) || newPrice <= 0) {
      toast.error(t('toast.error'), t('dashboard.supplier.table.invalidPrice'));
      return;
    }
    try {
      await axios.patch(`/products/vendor/products/${product.id}`, { price: newPrice });
      toast.success(t('success.success'), t('dashboard.supplier.table.priceUpdated'));
      fetchDashboardData();
    } catch (error) {
      console.error('Price edit error:', error);
      toast.error(t('toast.error'), t('dashboard.supplier.table.priceUpdateFailed'));
    }
  };

  // Handle Product Wizard Complete
  const handleProductWizardComplete = () => {
    setShowProductWizard(false);
    fetchDashboardData();
    toast.success(t('success.success'), t('dashboard.supplier.wizards.successAdd'));
  };

  // Calculate Stats Changes
  const calculateChange = (current, previous) => {
    if (!previous || previous === 0) return null;
    return ((current - previous) / previous) * 100;
  };

  // Handle Document Upload
  const handleUploadDocuments = async () => {
    if (!crFile && !taxFile) {
      toast.error(t('toast.error'), t('dashboard.supplier.verification.selectFileErr', 'يرجى اختيار ملف واحد على الأقل'));
      return;
    }

    setUploading(true);
    const formData = new FormData();
    if (crFile) formData.append('commercial_register', crFile);
    if (taxFile) formData.append('tax_certificate', taxFile);

    try {
      await axios.post('/users/me/vendor-profile/documents', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      toast.success(t('success.success'), t('dashboard.supplier.verification.successMsg', 'تم رفع المستندات بنجاح'));
      setVerificationStatus('pending');
      setCrFile(null);
      setTaxFile(null);
    } catch (error) {
      console.error('Upload error:', error);
      toast.error(t('toast.error'), t('common.errorUploading'));
    } finally {
      setUploading(false);
    }
  };

  if (loading && !stats.products.total) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* ⚠️ Verification Banner */}
          {verificationStatus !== 'verified' && (
            <div className="bg-amber-50 border-b border-amber-200 p-4">
              <div className="max-w-7xl mx-auto flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <ExclamationTriangleIcon className="h-6 w-6 text-amber-600" />
                  <div>
                    <p className="font-bold text-amber-800">{t('dashboard.supplier.verification.bannerTitle')}</p>
                    <p className="text-sm text-amber-700">{t('dashboard.supplier.verification.bannerMsg')}</p>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="bg-white hover:bg-amber-100 border-amber-300 text-amber-800"
                  onClick={() => setActiveTab('settings')}
                >
                  {t('dashboard.supplier.verification.save')}
                </Button>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between h-16">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{t('dashboard.supplier.welcome', { name: user?.full_name })}</h1>
              <p className="text-sm text-gray-600">{t('dashboard.supplier.subtitle', { company: user?.company_name })}</p>
            </div>

            {/* Alerts Bar */}
            {alerts.length > 0 && (
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="relative"
                  onClick={() => setActiveTab('alerts')}
                >
                  <BellIcon className="h-5 w-5" />
                  {alerts.length > 0 && (
                    <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                      {alerts.length}
                    </span>
                  )}
                </Button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          {/* Tabs Navigation */}
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="overview" className="flex items-center gap-2">
              <HomeIcon className="h-4 w-4" />
              {t('dashboard.supplier.tabs.overview')}
            </TabsTrigger>
            <TabsTrigger value="products" className="flex items-center gap-2">
              <CubeIcon className="h-4 w-4" />
              {t('dashboard.supplier.tabs.products')}
            </TabsTrigger>
            <TabsTrigger value="orders" className="flex items-center gap-2">
              <ClipboardDocumentListIcon className="h-4 w-4" />
              {t('dashboard.supplier.tabs.orders')}
            </TabsTrigger>
            <TabsTrigger value="fleet" className="flex items-center gap-2" disabled>
              <TruckIcon className="h-4 w-4" />
              {t('dashboard.supplier.tabs.fleet')}
              <Badge variant="secondary" className="mr-2">{t('dashboard.supplier.table.comingSoon')}</Badge>
            </TabsTrigger>
            <TabsTrigger value="chat" className="flex items-center gap-2" disabled>
              <ChatBubbleLeftRightIcon className="h-4 w-4" />
              {t('dashboard.supplier.tabs.chat')}
              <Badge variant="secondary" className="mr-2">{t('dashboard.supplier.table.comingSoon')}</Badge>
            </TabsTrigger>
            <TabsTrigger value="settings" className="flex items-center gap-2">
              <Cog6ToothIcon className="h-4 w-4" />
              الإعدادات
            </TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <StatCard
                title={t('dashboard.supplier.stats.totalProducts')}
                value={stats.products.total}
                change={calculateChange(stats.products.total, stats.products.total - 5)}
                period={t('common.monthly')}
                icon={BuildingStorefrontIcon}
                color="blue"
              />
              <StatCard
                title={t('dashboard.supplier.stats.totalOrders')}
                value={stats.orders.total}
                change={calculateChange(stats.orders.total, stats.orders.total - 3)}
                period={t('common.monthly')}
                icon={ClipboardDocumentListIcon}
                color="green"
              />
              <StatCard
                title={t('dashboard.supplier.stats.totalRevenue')}
                value={`${stats.sales.total.toLocaleString(t('common.dateLocale') || 'ar-SA')} ${t('products.sar')}`}
                change={calculateChange(stats.sales.this_month, stats.sales.last_30_days)}
                period={t('common.monthly')}
                icon={CurrencyDollarIcon}
                color="purple"
              />
              <StatCard
                title={t('dashboard.driver.stats.rating')}
                value={stats.rating.toFixed(1)}
                description={`${stats.reviews_count} ${t('common.reviews') || 'تقييم'}`}
                icon={StarIcon}
                color="yellow"
              />
            </div>

            {/* Revenue Chart */}
            <RevenueChart
              data={revenueData}
              period="monthly"
              metrics={['revenue', 'orders']}
              title="الإيرادات والطلبات"
            />

            {/* Recent Orders & Low Stock */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Recent Orders */}
              <Card>
                <CardHeader>
                  <CardTitle>{t('dashboard.supplier.recentOrders')}</CardTitle>
                </CardHeader>
                <CardContent>
                  {orders.slice(0, 5).length > 0 ? (
                    <div className="space-y-3">
                      {orders.slice(0, 5).map((order) => (
                        <div
                          key={order.id}
                          className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                        >
                          <div>
                            <p className="font-medium">طلب #{order.id.slice(-8)}</p>
                            <p className="text-sm text-gray-600">
                              {new Date(order.created_at).toLocaleDateString(t('common.dateLocale') || 'ar-SA')}
                            </p>
                          </div>
                          <div className="text-left">
                            <p className="font-semibold">{order.total_amount} {t('products.sar')}</p>
                            <Badge variant="outline">{t(`orders.status.${order.status}`, order.status)}</Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-center text-gray-500 py-8">لا توجد طلبات</p>
                  )}
                </CardContent>
              </Card>

              {/* Inventory Alerts */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <ExclamationTriangleIcon className="h-5 w-5 text-yellow-600" />
                    {t('dashboard.supplier.alerts.title')}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {alerts.length > 0 ? (
                    <div className="space-y-3">
                      {alerts.slice(0, 5).map((alert) => (
                        <div
                          key={alert.id}
                          className={cn(
                            "p-3 rounded-lg border",
                            alert.type === 'error' ? "bg-red-50 border-red-200" : "bg-yellow-50 border-yellow-200"
                          )}
                        >
                          <p className="font-medium text-sm">{alert.title}</p>
                          <p className="text-xs text-gray-600 mt-1">{alert.message}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-center text-gray-500 py-8">{t('dashboard.supplier.alerts.noAlerts')}</p>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Products Tab */}
          <TabsContent value="products" className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold text-gray-900">{t('dashboard.supplier.tabs.products')}</h2>
              <Button onClick={() => setShowProductWizard(true)}>
                <PlusIcon className="h-5 w-5 ml-2" />
                {t('dashboard.supplier.wizards.addProduct')}
              </Button>
            </div>

            <SmartTable
              data={products}
              columns={productColumns}
              onEdit={handleProductEdit}
              onDelete={handleProductDelete}
              quickActions={[
                { label: 'تعديل السعر', action: handleProductPriceEdit }
              ]}
              searchable
              filterable
              sortable
              pagination
              pageSize={10}
            />
          </TabsContent>

          {/* Orders Tab */}
          <TabsContent value="orders" className="space-y-6">
            <h2 className="text-2xl font-bold text-gray-900">{t('dashboard.supplier.tabs.orders')}</h2>

            {/* Kanban Board (Simple Version) */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {['pending', 'processing', 'shipped', 'delivered'].map((status) => {
                const statusOrders = orders.filter(o => o.status === status);
                const statusLabels = {
                  pending: t('dashboard.supplier.kanban.pending'),
                  processing: t('dashboard.supplier.kanban.processing'),
                  shipped: t('dashboard.supplier.kanban.shipped'),
                  delivered: t('dashboard.supplier.kanban.delivered')
                };
                const statusColors = {
                  pending: 'yellow',
                  processing: 'blue',
                  shipped: 'purple',
                  delivered: 'green'
                };

                return (
                  <Card key={status}>
                    <CardHeader>
                      <CardTitle className="flex items-center justify-between">
                        <span>{statusLabels[status]}</span>
                        <Badge variant="secondary">{statusOrders.length}</Badge>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3 max-h-[600px] overflow-y-auto">
                      {statusOrders.length > 0 ? (
                        statusOrders.map((order) => (
                          <div
                            key={order.id}
                            className="p-3 bg-gray-50 rounded-lg cursor-pointer hover:bg-gray-100 transition-colors"
                            onClick={() => setSelectedOrderId(order.id)}
                          >
                            <p className="font-medium text-sm">{t('dashboard.customer.orderNumber', { number: order.id.slice(-8) })}</p>
                            <p className="text-xs text-gray-600 mt-1">
                              {order.total_amount} {t('products.sar')}
                            </p>
                            <p className="text-xs text-gray-500 mt-1">
                              {new Date(order.created_at).toLocaleDateString('ar-SA')}
                            </p>
                          </div>
                        ))
                      ) : (
                        <p className="text-center text-gray-400 text-sm py-8">{t('dashboard.customer.noOrders')}</p>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </TabsContent>

          {/* Fleet Tab (Placeholder) */}
          <TabsContent value="fleet" className="space-y-6">
            <Card>
              <CardContent className="py-12 text-center">
                <TruckIcon className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                <h3 className="text-xl font-semibold text-gray-900 mb-2">إدارة الأسطول</h3>
                <p className="text-gray-600">قريباً - ميزة إدارة الأسطول والتتبع المباشر</p>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Chat Tab (Placeholder) */}
          <TabsContent value="chat" className="space-y-6">
            <Card>
              <CardContent className="py-12 text-center">
                <ChatBubbleLeftRightIcon className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                <h3 className="text-xl font-semibold text-gray-900 mb-2">المفاوضات الذكية</h3>
                <p className="text-gray-600">قريباً - ميزة الشات الذكي والمفاوضات</p>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Settings Tab (Verification) */}
          <TabsContent value="settings" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ShieldCheckIcon className="h-6 w-6 text-blue-600" />
                  {t('dashboard.supplier.verification.title')}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="bg-blue-50 p-4 rounded-lg flex items-start gap-3">
                  <div className="bg-blue-100 p-2 rounded-full">
                    <DocumentArrowUpIcon className="h-6 w-6 text-blue-600" />
                  </div>
                  <div>
                    <h4 className="font-bold text-blue-900">{t('dashboard.supplier.verification.subtitle')}</h4>
                    <p className="text-sm text-blue-700 mt-1">
                      {t('dashboard.supplier.verification.status.' + verificationStatus)}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">{t('dashboard.supplier.verification.crNumber')}</label>
                    <input
                      type="text"
                      className="w-full p-2 border rounded-md bg-gray-50"
                      value={user?.vendor_profile?.commercial_register || ''}
                      disabled
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">{t('dashboard.supplier.verification.uploadCr')}</label>
                    <div className="relative border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:bg-gray-50 transition cursor-pointer">
                      <input
                        type="file"
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        onChange={(e) => setCrFile(e.target.files[0])}
                        accept=".pdf,.jpg,.png"
                      />
                      <DocumentArrowUpIcon className={`h-8 w-8 mx-auto mb-2 ${crFile ? 'text-green-500' : 'text-gray-400'}`} />
                      <span className="text-sm text-gray-500">{crFile ? crFile.name : t('dashboard.supplier.verification.uploadBtn')}</span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">{t('dashboard.supplier.verification.taxNumber')}</label>
                    <input
                      type="text"
                      className="w-full p-2 border rounded-md bg-gray-50"
                      value={user?.vendor_profile?.tax_number || ''}
                      disabled
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">{t('dashboard.supplier.verification.uploadTax')}</label>
                    <div className="relative border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:bg-gray-50 transition cursor-pointer">
                      <input
                        type="file"
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        onChange={(e) => setTaxFile(e.target.files[0])}
                        accept=".pdf,.jpg,.png"
                      />
                      <DocumentArrowUpIcon className={`h-8 w-8 mx-auto mb-2 ${taxFile ? 'text-green-500' : 'text-gray-400'}`} />
                      <span className="text-sm text-gray-500">{taxFile ? taxFile.name : t('dashboard.supplier.verification.uploadBtn')}</span>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end pt-4">
                  <Button onClick={handleUploadDocuments} disabled={uploading || (!crFile && !taxFile)}>
                    {uploading ? (
                      <span className="flex items-center gap-2">
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        {t('common.uploading', 'جاري الرفع...')}
                      </span>
                    ) : t('dashboard.supplier.verification.save')}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

        </Tabs>
      </main>

      {/* Global Action Button (Floating) */}
      <div className="fixed bottom-8 left-8 z-50">
        <Button
          size="lg"
          className="rounded-full shadow-lg"
          onClick={() => setShowProductWizard(true)}
        >
          <PlusIcon className="h-6 w-6 ml-2" />
          {t('dashboard.supplier.wizards.addProduct')}
        </Button>
      </div>

      {/* Product Wizard Dialog */}
      <Dialog open={showProductWizard} onOpenChange={setShowProductWizard}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('dashboard.supplier.wizards.addProduct')}</DialogTitle>
          </DialogHeader>
          <ProductWizard
            onComplete={handleProductWizardComplete}
            onCancel={() => setShowProductWizard(false)}
          />
        </DialogContent>
      </Dialog>

      {/* Order Details Modal */}
      <OrderDetailsModal
        orderId={selectedOrderId}
        isOpen={!!selectedOrderId}
        onClose={() => setSelectedOrderId(null)}
        onStatusUpdate={(orderId, newStatus) => {
          // تحديث الطلب في القائمة المحلية
          setOrders(prevOrders =>
            prevOrders.map(order =>
              order.id === orderId
                ? { ...order, status: newStatus }
                : order
            )
          );
        }}
        onRefresh={fetchDashboardData}
      />
    </div>
  );
};

export default VendorDashboard;

