/**
 * Order Details Modal - مودال تفاصيل الطلب
 * ==========================================
 * 
 * "مركز عمليات مصغر" لكل طلب - يعرض:
 * - بيانات العميل والموقع
 * - قائمة الأصناف (الكمية، السعر، الإجمالي)
 * - الأزرار التشغيلية (طباعة البوليصة، تعيين سائق، تحديث الحالة)
 */

import React, { useState, useEffect } from 'react';
import axios from '../../../../config/axios/interceptors';
import { useToast } from '../../../ui/toast';
import DispatchShipmentModal from './DispatchShipmentModal';

// Icons - استخدام @heroicons/react (مثل باقي المشروع)
import {
  XMarkIcon,
  PrinterIcon,
  MapPinIcon,
  TruckIcon,
  UserIcon,
  PhoneIcon,
  CalendarIcon,
  ClockIcon,
  DocumentTextIcon,
} from '@heroicons/react/24/outline';

const OrderDetailsModal = ({ orderId, isOpen, onClose, onStatusUpdate, onRefresh }) => {
  const { toast } = useToast();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [showDispatchModal, setShowDispatchModal] = useState(false);
  const [shipments, setShipments] = useState([]);

  // جلب تفاصيل الطلب عند الفتح
  useEffect(() => {
    if (isOpen && orderId) {
      fetchOrderDetails();
    }
  }, [isOpen, orderId]);

  const fetchOrderDetails = async () => {
    setLoading(true);
    setError(null);
    try {
      // استخدام API الحقيقي للمورد
      const [orderResponse, shipmentsResponse] = await Promise.all([
        axios.get(`/orders/vendor/orders/${orderId}`),
        axios.get(`/orders/vendor/orders/${orderId}/shipments`).catch(() => ({ data: [] }))
      ]);
      setOrder(orderResponse.data);
      setShipments(shipmentsResponse.data || []);
    } catch (err) {
      console.error("Failed to fetch order:", err);
      setError("تعذر تحميل تفاصيل الطلب. يرجى المحاولة مرة أخرى.");
      toast.error('خطأ', 'تعذر تحميل تفاصيل الطلب');
    } finally {
      setLoading(false);
    }
  };

  // وظيفة تحديث حالة الطلب
  const handleStatusUpdate = async (newStatus) => {
    if (!order || updatingStatus) return;

    setUpdatingStatus(true);
    try {
      await axios.post(`/orders/vendor/orders/${orderId}/status`, {
        status: newStatus,
        notes: `تم تحديث الحالة إلى ${newStatus}`
      });

      toast.success('نجح', 'تم تحديث حالة الطلب بنجاح');
      
      // تحديث الطلب محلياً
      setOrder(prev => ({
        ...prev,
        status: newStatus,
        status_display: getStatusDisplay(newStatus)
      }));

      // إشعار المكون الأب
      if (onStatusUpdate) {
        onStatusUpdate(orderId, newStatus);
      }

      // إعادة تحميل البيانات
      if (onRefresh) {
        onRefresh();
      }
    } catch (err) {
      console.error("Failed to update order status:", err);
      toast.error('خطأ', 'تعذر تحديث حالة الطلب');
    } finally {
      setUpdatingStatus(false);
    }
  };

  // وظيفة طباعة بوليصة الشحن
  const handlePrint = () => {
    window.print();
  };

  // تحويل حالة الطلب إلى نص عربي
  const getStatusDisplay = (status) => {
    const statusMap = {
      'PENDING': 'قيد الانتظار',
      'CONFIRMED': 'مؤكد',
      'PROCESSING': 'قيد التجهيز',
      'READY': 'جاهز للاستلام',
      'SHIPPED': 'تم الشحن',
      'DELIVERED': 'تم التسليم',
      'CANCELLED': 'ملغي',
      'REFUNDED': 'مسترد'
    };
    return statusMap[status] || status;
  };

  // تنسيق التاريخ
  const formatDate = (dateString) => {
    if (!dateString) return '...';
    const date = new Date(dateString);
    return date.toLocaleDateString('ar-SA', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // تنسيق المبلغ
  const formatCurrency = (amount) => {
    if (!amount) return '0.00';
    return parseFloat(amount).toFixed(2);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 print:p-0">
      {/* Modal Container */}
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col print:shadow-none print:w-full print:max-w-none print:h-auto">
        
        {/* Header */}
        <div className="flex justify-between items-center p-6 border-b border-gray-100 bg-gray-50 print:hidden">
          <div>
            <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
              <DocumentTextIcon className="w-5 h-5 text-blue-600" />
              تفاصيل الطلب #{order?.order_number || orderId?.slice(0, 8)}
            </h2>
            <p className="text-sm text-gray-500 mt-1">
              تاريخ الطلب: {order ? formatDate(order.created_at) : '...'}
            </p>
          </div>
          <div className="flex gap-3">
            <button 
              onClick={handlePrint}
              className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
            >
              <PrinterIcon className="w-4 h-4" />
              طباعة البوليصة
            </button>
            <button 
              onClick={onClose}
              className="p-2 hover:bg-gray-200 rounded-full transition-colors"
            >
              <XMarkIcon className="w-6 h-6 text-gray-500" />
            </button>
          </div>
        </div>

        {/* Content (Scrollable) */}
        <div className="flex-1 overflow-y-auto p-6 print:overflow-visible">
          {loading ? (
            <div className="flex flex-col items-center justify-center h-64 space-y-4">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
              <p className="text-gray-500">جاري تحميل البيانات...</p>
            </div>
          ) : error ? (
            <div className="text-center p-10 bg-red-50 rounded-lg border border-red-100">
              <p className="text-red-600 mb-4">{error}</p>
              <button 
                onClick={fetchOrderDetails} 
                className="text-blue-600 hover:underline"
              >
                إعادة المحاولة
              </button>
            </div>
          ) : order ? (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              
              {/* Right Column: Order Items */}
              <div className="lg:col-span-2 space-y-6">
                {/* Status Card */}
                <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 flex justify-between items-center print:hidden">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-blue-100 rounded-full">
                      <ClockIcon className="w-5 h-5 text-blue-600" />
                    </div>
                    <div>
                      <p className="text-sm text-gray-500">الحالة الحالية</p>
                      <p className="font-bold text-blue-700">
                        {getStatusDisplay(order.status)}
                      </p>
                    </div>
                  </div>
                  {/* أزرار تغيير الحالة السريع */}
                  <div className="flex gap-2">
                    {order.status === 'PENDING' && (
                      <button 
                        onClick={() => handleStatusUpdate('CONFIRMED')}
                        disabled={updatingStatus}
                        className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {updatingStatus ? 'جاري...' : 'قبول الطلب'}
                      </button>
                    )}
                    {order.status === 'CONFIRMED' && (
                      <button 
                        onClick={() => handleStatusUpdate('PROCESSING')}
                        disabled={updatingStatus}
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {updatingStatus ? 'جاري...' : 'بدء التجهيز'}
                      </button>
                    )}
                    {order.status === 'PROCESSING' && (
                      <button 
                        onClick={() => handleStatusUpdate('READY')}
                        disabled={updatingStatus}
                        className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {updatingStatus ? 'جاري...' : 'جاهز للاستلام'}
                      </button>
                    )}
                  </div>
                </div>

                {/* Items Table */}
                <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
                  <table className="w-full text-right">
                    <thead className="bg-gray-50 text-gray-500 text-sm">
                      <tr>
                        <th className="p-4 font-medium">المنتج</th>
                        <th className="p-4 font-medium">الكمية</th>
                        <th className="p-4 font-medium">سعر الوحدة</th>
                        <th className="p-4 font-medium">الإجمالي</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {order.items?.map((item) => (
                        <tr key={item.id}>
                          <td className="p-4">
                            <p className="font-bold text-gray-800">
                              {item.product_name || item.product?.name || 'منتج'}
                            </p>
                            {item.variant_name && (
                              <p className="text-xs text-gray-500">{item.variant_name}</p>
                            )}
                          </td>
                          <td className="p-4">{item.quantity}</td>
                          <td className="p-4">{formatCurrency(item.unit_price)} ر.س</td>
                          <td className="p-4 font-bold">
                            {formatCurrency(item.quantity * item.unit_price)} ر.س
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-gray-50">
                      <tr>
                        <td colSpan="3" className="p-4 font-bold text-gray-600">
                          المجموع الفرعي
                        </td>
                        <td className="p-4 font-bold text-gray-800">
                          {formatCurrency(order.subtotal)} ر.س
                        </td>
                      </tr>
                      {order.tax > 0 && (
                        <tr>
                          <td colSpan="3" className="p-4 font-bold text-gray-600">
                            الضريبة (15%)
                          </td>
                          <td className="p-4 font-bold text-gray-800">
                            {formatCurrency(order.tax)} ر.س
                          </td>
                        </tr>
                      )}
                      <tr className="bg-blue-50">
                        <td colSpan="3" className="p-4 font-bold text-blue-800">
                          الإجمالي الكلي
                        </td>
                        <td className="p-4 font-bold text-blue-800 text-lg">
                          {formatCurrency(order.total)} ر.س
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {/* Left Column: Customer & Delivery Info */}
              <div className="space-y-6">
                {/* Customer Info */}
                <div className="bg-white rounded-lg border border-gray-200 p-5 shadow-sm">
                  <h3 className="text-gray-900 font-bold mb-4 flex items-center gap-2">
                    <UserIcon className="w-5 h-5 text-gray-400" />
                    بيانات العميل
                  </h3>
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center text-gray-600 font-bold">
                        {order.customer_name?.[0] || order.customer?.first_name?.[0] || 'ع'}
                      </div>
                      <div>
                        <p className="font-bold text-gray-800">
                          {order.customer_name || 
                           (order.customer ? `${order.customer.first_name} ${order.customer.last_name}` : 'عميل')}
                        </p>
                        <p className="text-sm text-gray-500">عميل مميز</p>
                      </div>
                    </div>
                    <div className="border-t border-gray-100 my-2"></div>
                    <div className="flex items-center gap-2 text-gray-600">
                      <PhoneIcon className="w-4 h-4" />
                      <span dir="ltr">
                        {order.customer_phone || order.customer?.phone_number || 'غير متوفر'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Delivery Address */}
                <div className="bg-white rounded-lg border border-gray-200 p-5 shadow-sm">
                  <h3 className="text-gray-900 font-bold mb-4 flex items-center gap-2">
                    <MapPinIcon className="w-5 h-5 text-gray-400" />
                    عنوان التوصيل
                  </h3>
                  <p className="text-gray-600 text-sm leading-relaxed mb-4">
                    {order.delivery_address || 
                     (order.delivery_address_obj ? 
                       `${order.delivery_address_obj.address || ''}, ${order.delivery_address_obj.city || ''}, ${order.delivery_address_obj.district || ''}`.trim() 
                       : 'استلام من الفرع')}
                  </p>
                  {order.delivery_location && (
                    <a 
                      href={`https://www.google.com/maps/search/?api=1&query=${order.delivery_location.lat || order.delivery_location.latitude},${order.delivery_location.lng || order.delivery_location.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-2 w-full py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 text-sm font-medium transition-colors"
                    >
                      <MapPinIcon className="w-4 h-4" />
                      عرض على الخريطة
                    </a>
                  )}
                </div>

                {/* Fleet / Shipments */}
                <div className="bg-white rounded-lg border border-gray-200 p-5 shadow-sm print:hidden">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-gray-900 font-bold flex items-center gap-2">
                      <TruckIcon className="w-5 h-5 text-gray-400" />
                      الشحنات ({shipments.length})
                    </h3>
                    <button
                      onClick={() => setShowDispatchModal(true)}
                      className="px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium transition-colors flex items-center gap-1"
                    >
                      <TruckIcon className="w-4 h-4" />
                      إرسال شحنة
                    </button>
                  </div>
                  
                  {shipments.length > 0 ? (
                    <div className="space-y-3">
                      {shipments.map((shipment) => (
                        <div
                          key={shipment.id}
                          className="p-3 bg-gray-50 rounded-lg border border-gray-200"
                        >
                          <div className="flex items-center justify-between mb-2">
                            <div>
                              <p className="font-bold text-gray-800">
                                {shipment.shipment_number}
                              </p>
                              <p className="text-xs text-gray-500">
                                {shipment.driver_name || shipment.external_driver_name || 'غير محدد'}
                              </p>
                            </div>
                            <span className={`text-xs px-2 py-1 rounded ${
                              shipment.status === 'delivered' ? 'bg-green-100 text-green-800' :
                              shipment.status === 'in_transit' ? 'bg-blue-100 text-blue-800' :
                              'bg-yellow-100 text-yellow-800'
                            }`}>
                              {getStatusDisplay(shipment.status)}
                            </span>
                          </div>
                          <p className="text-xs text-gray-600">
                            الكمية: {shipment.total_quantity} | 
                            رقم التتبع: {shipment.tracking_number}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-center text-gray-500 py-4 text-sm">
                      لم يتم إرسال أي شحنات بعد
                    </p>
                  )}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Dispatch Shipment Modal */}
      <DispatchShipmentModal
        order={order}
        isOpen={showDispatchModal}
        onClose={() => setShowDispatchModal(false)}
        onSuccess={() => {
          fetchOrderDetails();
          if (onRefresh) onRefresh();
        }}
      />
    </div>
  );
};

export default OrderDetailsModal;

