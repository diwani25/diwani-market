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
import ProductEditModal from './components/ProductEditModal';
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
  StarIcon
} from '@heroicons/react/24/outline';

const VendorDashboard = () => {
  const { user } = useAuth();
  const { toast } = useToast();

  // State
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [showProductWizard, setShowProductWizard] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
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

  // Fetch Dashboard Data on mount only
  useEffect(() => {
    fetchDashboardData();
  }, []); // Run only once on mount
  
  // Auto-refresh every 30 seconds only when wizard is not open
  useEffect(() => {
    if (showProductWizard) {
      // Don't refresh when wizard is open
      return;
    }
    const interval = setInterval(fetchDashboardData, 30000);
    return () => clearInterval(interval);
  }, [showProductWizard]);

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
      toast.error('خطأ', 'حدث خطأ في تحميل بيانات لوحة التحكم');
    } finally {
      setLoading(false);
    }
  };

  // Generate Revenue Data (Mock)
  const generateRevenueData = () => {
    const data = [];
    for (let i = 29; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      data.push({
        date: date.toLocaleDateString('ar-SA', { month: 'short', day: 'numeric' }),
        label: date.toLocaleDateString('ar-SA', { month: 'short', day: 'numeric' }),
        revenue: Math.floor(Math.random() * 50000) + 10000,
        orders: Math.floor(Math.random() * 20) + 5,
        products: Math.floor(Math.random() * 10) + 2
      });
    }
    setRevenueData(data);
  };

  // Check Inventory Alerts
  const checkInventoryAlerts = (productsList) => {
    const alertsList = [];
    productsList.forEach(product => {
      if (product.stock_quantity <= 0) {
        alertsList.push({
          id: `alert-${product.id}`,
          type: 'error',
          title: 'نفاد المخزون',
          message: `${product.name} - المخزون نافذ`,
          product: product
        });
      } else if (product.stock_quantity <= 10) {
        alertsList.push({
          id: `alert-${product.id}`,
          type: 'warning',
          title: 'تنبيه مخزون',
          message: `${product.name} - المخزون منخفض (${product.stock_quantity} متبقي)`,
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
      label: 'اسم المنتج',
      render: (row) => (
        <div className="flex items-center gap-3">
          {row.images && row.images.length > 0 ? (
            <img
              src={row.images[0]}
              alt={row.name}
              className="w-10 h-10 rounded-lg object-cover"
            />
          ) : (
            <div className="w-10 h-10 rounded-lg bg-gray-200 flex items-center justify-center">
              <CubeIcon className="h-5 w-5 text-gray-400" />
            </div>
          )}
          <span className="font-medium">{row.name}</span>
        </div>
      )
    },
    {
      key: 'price',
      label: 'السعر',
      render: (row) => (
        <div className="flex items-center gap-2">
          <span className="font-semibold text-blue-600">{row.price} ر.س</span>
          <button
            onClick={(e) => {
              e.stopPropagation();
              handleProductPriceEdit(row);
            }}
            className="p-1 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
            title="تعديل السعر"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
              <path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10" />
            </svg>
          </button>
        </div>
      )
    },
    {
      key: 'stock_quantity',
      label: 'المخزون',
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
      label: 'الحالة',
      render: (row) => (
        <Badge variant={row.status === 'active' ? 'default' : 'secondary'}>
          {row.status === 'active' ? 'نشط' : 'غير نشط'}
        </Badge>
      )
    },
    {
      key: 'actions',
      label: 'إجراءات سريعة',
      sortable: false,
      render: (row) => (
        <div className="flex items-center gap-1">
          <button
            onClick={(e) => {
              e.stopPropagation();
              handleProductEdit(row);
            }}
            className="p-2 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
            title="تعديل"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
              <path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10" />
            </svg>
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              handleProductDelete(row);
            }}
            className="p-2 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
            title="حذف"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
              <path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
            </svg>
          </button>
        </div>
      )
    }
  ];

  // Handle Product Actions
  const handleProductEdit = (product) => {
    setEditingProduct(product);
  };

  const handleProductDelete = async (product) => {
    if (window.confirm(`هل أنت متأكد من حذف ${product.name}؟`)) {
      try {
        await axios.delete(`/products/vendor/products/${product.id}`);
        toast.success('نجح', 'تم حذف المنتج بنجاح');
        fetchDashboardData();
      } catch (error) {
        toast.error('خطأ', 'فشل حذف المنتج');
      }
    }
  };

  const handleProductPriceEdit = (product) => {
    // فتح modal التعديل مع التركيز على السعر
    setEditingProduct(product);
  };

  // Handle Product Wizard Complete
  const handleProductWizardComplete = () => {
    setShowProductWizard(false);
    fetchDashboardData();
    toast.success('نجح', 'تم إضافة المنتج بنجاح');
  };

  // Calculate Stats Changes
  const calculateChange = (current, previous) => {
    if (!previous || previous === 0) return null;
    return ((current - previous) / previous) * 100;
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
          <div className="flex items-center justify-between h-16">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">لوحة التحكم</h1>
              <p className="text-sm text-gray-600">مرحباً، {user?.full_name}</p>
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
              الرئيسية
            </TabsTrigger>
            <TabsTrigger value="products" className="flex items-center gap-2">
              <CubeIcon className="h-4 w-4" />
              المنتجات
            </TabsTrigger>
            <TabsTrigger value="orders" className="flex items-center gap-2">
              <ClipboardDocumentListIcon className="h-4 w-4" />
              الطلبات
            </TabsTrigger>
            <TabsTrigger value="fleet" className="flex items-center gap-2" disabled>
              <TruckIcon className="h-4 w-4" />
              الأسطول
              <Badge variant="secondary" className="mr-2">قريباً</Badge>
            </TabsTrigger>
            <TabsTrigger value="chat" className="flex items-center gap-2" disabled>
              <ChatBubbleLeftRightIcon className="h-4 w-4" />
              المفاوضات
              <Badge variant="secondary" className="mr-2">قريباً</Badge>
            </TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <StatCard
                title="إجمالي المنتجات"
                value={stats.products.total}
                change={calculateChange(stats.products.total, stats.products.total - 5)}
                period="شهري"
                icon={BuildingStorefrontIcon}
                color="blue"
              />
              <StatCard
                title="إجمالي الطلبات"
                value={stats.orders.total}
                change={calculateChange(stats.orders.total, stats.orders.total - 3)}
                period="شهري"
                icon={ClipboardDocumentListIcon}
                color="green"
              />
              <StatCard
                title="إجمالي الإيرادات"
                value={`${stats.sales.total.toLocaleString('ar-SA')} ر.س`}
                change={calculateChange(stats.sales.this_month, stats.sales.last_30_days)}
                period="شهري"
                icon={CurrencyDollarIcon}
                color="purple"
              />
              <StatCard
                title="التقييم"
                value={stats.rating.toFixed(1)}
                description={`${stats.reviews_count} تقييم`}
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
                  <CardTitle>الطلبات الأخيرة</CardTitle>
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
                              {new Date(order.created_at).toLocaleDateString('ar-SA')}
                            </p>
                          </div>
                          <div className="text-left">
                            <p className="font-semibold">{order.total_amount} ر.س</p>
                            <Badge variant="outline">{order.status}</Badge>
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
                    تنبيهات المخزون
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
                    <p className="text-center text-gray-500 py-8">لا توجد تنبيهات</p>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Products Tab */}
          <TabsContent value="products" className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold text-gray-900">إدارة المنتجات</h2>
              <Button onClick={() => setShowProductWizard(true)}>
                <PlusIcon className="h-5 w-5 ml-2" />
                إضافة منتج
              </Button>
            </div>

            <SmartTable
              data={products}
              columns={productColumns}
              searchable
              filterable
              sortable
              pagination
              pageSize={10}
              emptyMessage="لا توجد منتجات - قم بإضافة منتج جديد"
            />
          </TabsContent>

          {/* Orders Tab */}
          <TabsContent value="orders" className="space-y-6">
            <h2 className="text-2xl font-bold text-gray-900">إدارة الطلبات</h2>
            
            {/* Kanban Board (Simple Version) */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {['pending', 'processing', 'shipped', 'delivered'].map((status) => {
                const statusOrders = orders.filter(o => o.status === status);
                const statusLabels = {
                  pending: 'معلق',
                  processing: 'قيد التجهيز',
                  shipped: 'في الطريق',
                  delivered: 'تم التسليم'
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
                            <p className="font-medium text-sm">طلب #{order.id.slice(-8)}</p>
                            <p className="text-xs text-gray-600 mt-1">
                              {order.total_amount} ر.س
                            </p>
                            <p className="text-xs text-gray-500 mt-1">
                              {new Date(order.created_at).toLocaleDateString('ar-SA')}
                            </p>
                          </div>
                        ))
                      ) : (
                        <p className="text-center text-gray-400 text-sm py-8">لا توجد طلبات</p>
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
          إضافة منتج
        </Button>
      </div>

      {/* Product Wizard (uses its own dialog wrapper) */}
      {showProductWizard && (
        <ProductWizard
          onComplete={handleProductWizardComplete}
          onCancel={() => setShowProductWizard(false)}
        />
      )}

      {/* Product Edit Modal */}
      {editingProduct && (
        <ProductEditModal
          product={editingProduct}
          onClose={() => setEditingProduct(null)}
          onSave={() => {
            setEditingProduct(null);
            fetchDashboardData();
          }}
        />
      )}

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

