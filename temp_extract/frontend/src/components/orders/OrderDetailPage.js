/**
 * صفحة تفاصيل الطلب - منصة ديواني
 */

import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import axios from '../../config/axios/interceptors';
import { useAuth } from '../../App';
import {
  ArrowRightIcon,
  ClipboardDocumentListIcon,
  TruckIcon,
  CheckCircleIcon,
  ClockIcon,
  MapPinIcon,
  PhoneIcon,
  CurrencyDollarIcon,
  ShoppingBagIcon,
  ChatBubbleLeftRightIcon,
  DocumentTextIcon,
  ExclamationCircleIcon
} from '@heroicons/react/24/outline';

const OrderDetailPage = () => {
  const { orderId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchOrderDetails();
  }, [orderId]);

  const fetchOrderDetails = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`/orders/orders/${orderId}`);
      setOrder(response.data);
    } catch (err) {
      console.error('Error fetching order:', err);
      setError('حدث خطأ في تحميل تفاصيل الطلب');
    } finally {
      setLoading(false);
    }
  };

  const getStatusInfo = (status) => {
    const statusMap = {
      draft: { label: 'مسودة', color: 'gray', icon: ClipboardDocumentListIcon },
      pending: { label: 'في انتظار التأكيد', color: 'yellow', icon: ClockIcon },
      confirmed: { label: 'تم التأكيد', color: 'blue', icon: CheckCircleIcon },
      processing: { label: 'قيد التجهيز', color: 'blue', icon: ClipboardDocumentListIcon },
      shipped: { label: 'في الطريق', color: 'purple', icon: TruckIcon },
      delivered: { label: 'تم التوصيل', color: 'green', icon: CheckCircleIcon },
      cancelled: { label: 'ملغي', color: 'red', icon: ExclamationCircleIcon }
    };
    return statusMap[status] || statusMap.draft;
  };

  const getPaymentStatusInfo = (status) => {
    const statusMap = {
      pending: { label: 'في انتظار الدفع', color: 'yellow' },
      paid: { label: 'مدفوع', color: 'green' },
      failed: { label: 'فشل الدفع', color: 'red' },
      refunded: { label: 'مسترد', color: 'gray' }
    };
    return statusMap[status] || statusMap.pending;
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">جاري تحميل تفاصيل الطلب...</p>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center max-w-md">
          <ExclamationCircleIcon className="h-16 w-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-gray-900 mb-2">حدث خطأ</h2>
          <p className="text-gray-600 mb-6">{error || 'لم يتم العثور على الطلب'}</p>
          <Link
            to="/orders"
            className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            <ArrowRightIcon className="h-5 w-5" />
            العودة للطلبات
          </Link>
        </div>
      </div>
    );
  }

  const statusInfo = getStatusInfo(order.status);
  const paymentInfo = getPaymentStatusInfo(order.payment_status);
  const StatusIcon = statusInfo.icon;

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4">
        {/* Header */}
        <div className="mb-6">
          <Link
            to="/orders"
            className="inline-flex items-center gap-2 text-gray-600 hover:text-blue-600 mb-4"
          >
            <ArrowRightIcon className="h-5 w-5" />
            العودة للطلبات
          </Link>
          
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
                <ClipboardDocumentListIcon className="h-8 w-8 text-blue-600" />
                طلب #{order.order_number || order.id?.slice(-8)}
              </h1>
              <p className="text-gray-600 mt-1">
                {order.created_at && new Date(order.created_at).toLocaleDateString('ar-SA', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit'
                })}
              </p>
            </div>
            
            <div className={`px-4 py-2 rounded-full flex items-center gap-2 bg-${statusInfo.color}-100 text-${statusInfo.color}-800`}>
              <StatusIcon className="h-5 w-5" />
              <span className="font-medium">{statusInfo.label}</span>
            </div>
          </div>
        </div>

        {/* Order Progress */}
        <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
          <h2 className="text-lg font-bold text-gray-900 mb-4">حالة الطلب</h2>
          <div className="flex items-center justify-between">
            {['pending', 'confirmed', 'processing', 'shipped', 'delivered'].map((step, index) => {
              const stepInfo = getStatusInfo(step);
              const StepIcon = stepInfo.icon;
              const isActive = ['pending', 'confirmed', 'processing', 'shipped', 'delivered'].indexOf(order.status) >= index;
              const isCurrent = order.status === step;
              
              return (
                <React.Fragment key={step}>
                  <div className={`flex flex-col items-center ${isCurrent ? 'scale-110' : ''}`}>
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
                      isActive ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-500'
                    } ${isCurrent ? 'ring-4 ring-blue-200' : ''}`}>
                      <StepIcon className="h-6 w-6" />
                    </div>
                    <span className={`text-xs mt-2 ${isActive ? 'text-blue-600 font-medium' : 'text-gray-500'}`}>
                      {stepInfo.label}
                    </span>
                  </div>
                  {index < 4 && (
                    <div className={`flex-1 h-1 mx-2 ${
                      ['pending', 'confirmed', 'processing', 'shipped', 'delivered'].indexOf(order.status) > index
                        ? 'bg-blue-600'
                        : 'bg-gray-200'
                    }`} />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Order Details */}
          <div className="bg-white rounded-xl shadow-sm p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
              <ShoppingBagIcon className="h-6 w-6 text-blue-600" />
              تفاصيل الطلب
            </h2>
            
            <div className="space-y-4">
              {order.items?.map((item, index) => (
                <div key={index} className="flex items-center gap-4 p-3 bg-gray-50 rounded-lg">
                  {item.product?.images?.[0] ? (
                    <img
                      src={item.product.images[0]}
                      alt={item.product?.name}
                      className="w-16 h-16 object-cover rounded-lg"
                    />
                  ) : (
                    <div className="w-16 h-16 bg-gray-200 rounded-lg flex items-center justify-center">
                      <ShoppingBagIcon className="h-8 w-8 text-gray-400" />
                    </div>
                  )}
                  <div className="flex-1">
                    <h4 className="font-medium text-gray-900">{item.product?.name || 'منتج'}</h4>
                    <p className="text-sm text-gray-600">
                      الكمية: {item.quantity} × {item.unit_price || item.price} ر.س
                    </p>
                  </div>
                  <div className="text-left">
                    <p className="font-bold text-blue-600">
                      {(item.quantity * (item.unit_price || item.price)).toFixed(2)} ر.س
                    </p>
                  </div>
                </div>
              ))}

              {(!order.items || order.items.length === 0) && (
                <div className="text-center py-8 text-gray-500">
                  <ShoppingBagIcon className="h-12 w-12 mx-auto mb-2 text-gray-400" />
                  <p>لا توجد منتجات</p>
                </div>
              )}
            </div>

            {/* Totals */}
            <div className="border-t mt-4 pt-4 space-y-2">
              <div className="flex justify-between text-gray-600">
                <span>المجموع الفرعي</span>
                <span>{order.subtotal || order.total_amount} ر.س</span>
              </div>
              {order.shipping_cost > 0 && (
                <div className="flex justify-between text-gray-600">
                  <span>الشحن</span>
                  <span>{order.shipping_cost} ر.س</span>
                </div>
              )}
              {order.tax_amount > 0 && (
                <div className="flex justify-between text-gray-600">
                  <span>الضريبة</span>
                  <span>{order.tax_amount} ر.س</span>
                </div>
              )}
              <div className="flex justify-between text-lg font-bold text-gray-900 pt-2 border-t">
                <span>الإجمالي</span>
                <span className="text-blue-600">{order.total_amount} ر.س</span>
              </div>
            </div>
          </div>

          {/* Right Column */}
          <div className="space-y-6">
            {/* Vendor Info */}
            {order.vendor && (
              <div className="bg-white rounded-xl shadow-sm p-6">
                <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                  <ShoppingBagIcon className="h-6 w-6 text-blue-600" />
                  معلومات المورد
                </h2>
                <div className="flex items-center gap-4">
                  {order.vendor.logo ? (
                    <img
                      src={order.vendor.logo}
                      alt={order.vendor.name}
                      className="w-16 h-16 object-cover rounded-lg"
                    />
                  ) : (
                    <div className="w-16 h-16 bg-blue-100 rounded-lg flex items-center justify-center">
                      <ShoppingBagIcon className="h-8 w-8 text-blue-600" />
                    </div>
                  )}
                  <div>
                    <h3 className="font-bold text-gray-900">{order.vendor.name}</h3>
                    {order.vendor.phone && (
                      <p className="text-sm text-gray-600 flex items-center gap-1 mt-1">
                        <PhoneIcon className="h-4 w-4" />
                        {order.vendor.phone}
                      </p>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => navigate('/chat')}
                  className="w-full mt-4 py-2 px-4 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 flex items-center justify-center gap-2"
                >
                  <ChatBubbleLeftRightIcon className="h-5 w-5" />
                  تواصل مع المورد
                </button>
              </div>
            )}

            {/* Delivery Info */}
            <div className="bg-white rounded-xl shadow-sm p-6">
              <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                <MapPinIcon className="h-6 w-6 text-blue-600" />
                عنوان التوصيل
              </h2>
              {order.delivery_address_text ? (
                <p className="text-gray-700">{order.delivery_address_text}</p>
              ) : order.delivery_address ? (
                <div className="text-gray-700">
                  <p>{order.delivery_address.address_line1}</p>
                  {order.delivery_address.address_line2 && (
                    <p>{order.delivery_address.address_line2}</p>
                  )}
                  <p>{order.delivery_address.city}, {order.delivery_address.postal_code}</p>
                </div>
              ) : (
                <p className="text-gray-500">لم يتم تحديد عنوان</p>
              )}
              
              {order.customer_notes && (
                <div className="mt-4 pt-4 border-t">
                  <h3 className="font-medium text-gray-900 mb-2">ملاحظات</h3>
                  <p className="text-gray-600">{order.customer_notes}</p>
                </div>
              )}
            </div>

            {/* Payment Info */}
            <div className="bg-white rounded-xl shadow-sm p-6">
              <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                <CurrencyDollarIcon className="h-6 w-6 text-blue-600" />
                معلومات الدفع
              </h2>
              <div className="flex items-center justify-between">
                <span className="text-gray-600">طريقة الدفع</span>
                <span className="font-medium">
                  {order.payment_method === 'cod' ? 'الدفع عند الاستلام' : 
                   order.payment_method === 'card' ? 'بطاقة ائتمان' : 
                   order.payment_method || 'غير محدد'}
                </span>
              </div>
              <div className="flex items-center justify-between mt-2">
                <span className="text-gray-600">حالة الدفع</span>
                <span className={`px-3 py-1 rounded-full text-sm bg-${paymentInfo.color}-100 text-${paymentInfo.color}-800`}>
                  {paymentInfo.label}
                </span>
              </div>
            </div>

            {/* Child Orders (for parent orders) */}
            {order.is_parent && order.child_orders?.length > 0 && (
              <div className="bg-white rounded-xl shadow-sm p-6">
                <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                  <DocumentTextIcon className="h-6 w-6 text-blue-600" />
                  الطلبات الفرعية
                </h2>
                <div className="space-y-3">
                  {order.child_orders.map((child) => (
                    <Link
                      key={child.id}
                      to={`/orders/${child.id}`}
                      className="block p-3 bg-gray-50 rounded-lg hover:bg-gray-100"
                    >
                      <div className="flex justify-between items-center">
                        <div>
                          <p className="font-medium text-gray-900">
                            طلب #{child.order_number || child.id?.slice(-8)}
                          </p>
                          <p className="text-sm text-gray-600">{child.vendor?.name}</p>
                        </div>
                        <span className="text-blue-600 font-bold">{child.total_amount} ر.س</span>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default OrderDetailPage;

