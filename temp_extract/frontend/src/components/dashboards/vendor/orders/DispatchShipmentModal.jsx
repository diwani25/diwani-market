/**
 * Dispatch Shipment Modal - مودال إرسال شحنة
 * ============================================
 * 
 * يسمح للمورد بتقسيم الطلب إلى شحنات وإرسالها
 */

import React, { useState, useEffect } from 'react';
import axios from '../../../../config/axios/interceptors';
import { useToast } from '../../../ui/toast';
import { Button } from '../../../ui/button';
import { Input } from '../../../ui/input';
import { Label } from '../../../ui/label';
import {
  XMarkIcon,
  TruckIcon,
  UserIcon,
  PhoneIcon,
  CheckCircleIcon,
} from '@heroicons/react/24/outline';

const DispatchShipmentModal = ({ order, isOpen, onClose, onSuccess }) => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [drivers, setDrivers] = useState([]);
  const [selectedDriver, setSelectedDriver] = useState(null);
  const [useExternalDriver, setUseExternalDriver] = useState(false);
  const [externalDriver, setExternalDriver] = useState({
    name: '',
    phone: '',
    vehicle: ''
  });
  const [shipmentItems, setShipmentItems] = useState([]);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (isOpen && order) {
      // تهيئة العناصر
      const items = order.items?.map(item => ({
        order_item_id: item.id,
        product_name: item.product_name || item.product?.name || 'منتج',
        total_quantity: item.quantity,
        shipped_quantity: 0, // سيتم حسابها من API
        selected_quantity: 0
      })) || [];
      setShipmentItems(items);
      
      // جلب السائقين المتاحين
      fetchAvailableDrivers();
      
      // جلب الكميات المرسلة سابقاً
      fetchShippedQuantities();
    }
  }, [isOpen, order]);

  const fetchAvailableDrivers = async () => {
    try {
      // TODO: استبدال بـ API حقيقي
      // const response = await axios.get('/drivers/available');
      // setDrivers(response.data);
      
      // Mock data للاختبار
      setDrivers([
        { id: '1', name: 'أحمد محمد', phone: '0501234569', vehicle: 'أ ب ج 1234' },
        { id: '2', name: 'خالد علي', phone: '0501234570', vehicle: 'د هـ و 5678' },
      ]);
    } catch (error) {
      console.error('Error fetching drivers:', error);
    }
  };

  const fetchShippedQuantities = async () => {
    if (!order) return;
    
    try {
      const response = await axios.get(`/orders/vendor/orders/${order.id}/shipments`);
      const shipments = response.data || [];
      
      // حساب الكميات المرسلة لكل عنصر
      const shippedByItem = {};
      shipments.forEach(shipment => {
        shipment.items?.forEach(item => {
          const itemId = item.order_item_id;
          shippedByItem[itemId] = (shippedByItem[itemId] || 0) + item.quantity;
        });
      });
      
      // تحديث الكميات المرسلة
      setShipmentItems(prev => prev.map(item => ({
        ...item,
        shipped_quantity: shippedByItem[item.order_item_id] || 0,
        available_quantity: item.total_quantity - (shippedByItem[item.order_item_id] || 0)
      })));
    } catch (error) {
      console.error('Error fetching shipments:', error);
    }
  };

  const handleQuantityChange = (itemId, quantity) => {
    setShipmentItems(prev => prev.map(item => {
      if (item.order_item_id === itemId) {
        const available = item.total_quantity - item.shipped_quantity;
        const newQuantity = Math.min(Math.max(0, quantity), available);
        return { ...item, selected_quantity: newQuantity };
      }
      return item;
    }));
  };

  const handleSubmit = async () => {
    // التحقق من البيانات
    const totalSelected = shipmentItems.reduce((sum, item) => sum + item.selected_quantity, 0);
    if (totalSelected === 0) {
      toast.error('خطأ', 'يجب تحديد كمية على الأقل');
      return;
    }

    if (!useExternalDriver && !selectedDriver) {
      toast.error('خطأ', 'يجب اختيار سائق');
      return;
    }

    if (useExternalDriver && (!externalDriver.name || !externalDriver.phone)) {
      toast.error('خطأ', 'يجب إدخال بيانات السائق الخارجي');
      return;
    }

    setLoading(true);
    try {
      const items = shipmentItems
        .filter(item => item.selected_quantity > 0)
        .map(item => ({
          order_item_id: item.order_item_id,
          quantity: item.selected_quantity
        }));

      const payload = {
        order_id: order.id,
        items: items,
        notes: notes,
      };

      if (useExternalDriver) {
        payload.external_driver_name = externalDriver.name;
        payload.external_driver_phone = externalDriver.phone;
        payload.external_driver_vehicle = externalDriver.vehicle;
      } else {
        payload.driver_id = selectedDriver;
      }

      await axios.post(`/orders/vendor/orders/${order.id}/shipments`, payload);

      toast.success('نجح', 'تم إرسال الشحنة بنجاح');
      
      if (onSuccess) {
        onSuccess();
      }
      
      onClose();
    } catch (error) {
      console.error('Error creating shipment:', error);
      toast.error('خطأ', error.response?.data?.error || 'فشل إرسال الشحنة');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen || !order) return null;

  const totalSelected = shipmentItems.reduce((sum, item) => sum + item.selected_quantity, 0);
  const totalRemaining = shipmentItems.reduce((sum, item) => sum + (item.total_quantity - item.shipped_quantity), 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex justify-between items-center p-6 border-b border-gray-100 bg-gray-50">
          <div>
            <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
              <TruckIcon className="w-5 h-5 text-blue-600" />
              إرسال شحنة جديدة
            </h2>
            <p className="text-sm text-gray-500 mt-1">
              طلب #{order.order_number || order.id?.slice(0, 8)}
            </p>
          </div>
          <button 
            onClick={onClose}
            className="p-2 hover:bg-gray-200 rounded-full transition-colors"
          >
            <XMarkIcon className="w-6 h-6 text-gray-500" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Items Selection */}
          <div>
            <h3 className="text-lg font-bold text-gray-900 mb-4">اختر الكميات المراد إرسالها</h3>
            <div className="space-y-4">
              {shipmentItems.map((item) => {
                const available = item.total_quantity - item.shipped_quantity;
                return (
                  <div key={item.order_item_id} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <p className="font-bold text-gray-800">{item.product_name}</p>
                        <p className="text-sm text-gray-500">
                          إجمالي: {item.total_quantity} | 
                          مرسل: {item.shipped_quantity} | 
                          متبقي: {available}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Label>الكمية:</Label>
                      <Input
                        type="number"
                        min="0"
                        max={available}
                        value={item.selected_quantity}
                        onChange={(e) => handleQuantityChange(item.order_item_id, parseInt(e.target.value) || 0)}
                        className="w-24"
                      />
                      <span className="text-sm text-gray-500">من {available} متاح</span>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-4 p-3 bg-blue-50 rounded-lg">
              <p className="text-sm text-gray-700">
                <span className="font-bold">المحدد:</span> {totalSelected} | 
                <span className="font-bold"> المتبقي:</span> {totalRemaining}
              </p>
            </div>
          </div>

          {/* Driver Selection */}
          <div>
            <h3 className="text-lg font-bold text-gray-900 mb-4">اختر السائق</h3>
            
            <div className="space-y-4">
              {/* Toggle: Internal vs External Driver */}
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    checked={!useExternalDriver}
                    onChange={() => setUseExternalDriver(false)}
                    className="w-4 h-4"
                  />
                  <span>سائق من النظام</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    checked={useExternalDriver}
                    onChange={() => setUseExternalDriver(true)}
                    className="w-4 h-4"
                  />
                  <span>سائق خارجي</span>
                </label>
              </div>

              {!useExternalDriver ? (
                <div className="space-y-2">
                  {drivers.length > 0 ? (
                    drivers.map((driver) => (
                      <div
                        key={driver.id}
                        onClick={() => setSelectedDriver(driver.id)}
                        className={`p-4 border-2 rounded-lg cursor-pointer transition-colors ${
                          selectedDriver === driver.id
                            ? 'border-blue-500 bg-blue-50'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center">
                              <UserIcon className="w-5 h-5 text-gray-600" />
                            </div>
                            <div>
                              <p className="font-bold text-gray-800">{driver.name}</p>
                              <p className="text-sm text-gray-500">{driver.vehicle}</p>
                            </div>
                          </div>
                          {selectedDriver === driver.id && (
                            <CheckCircleIcon className="w-6 h-6 text-blue-600" />
                          )}
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-center text-gray-500 py-4">لا يوجد سائقين متاحين</p>
                  )}
                </div>
              ) : (
                <div className="space-y-4 border border-gray-200 rounded-lg p-4">
                  <div>
                    <Label>اسم السائق</Label>
                    <Input
                      value={externalDriver.name}
                      onChange={(e) => setExternalDriver({ ...externalDriver, name: e.target.value })}
                      placeholder="أدخل اسم السائق"
                    />
                  </div>
                  <div>
                    <Label>رقم الهاتف</Label>
                    <Input
                      type="tel"
                      value={externalDriver.phone}
                      onChange={(e) => setExternalDriver({ ...externalDriver, phone: e.target.value })}
                      placeholder="0501234567"
                    />
                  </div>
                  <div>
                    <Label>رقم اللوحة (اختياري)</Label>
                    <Input
                      value={externalDriver.vehicle}
                      onChange={(e) => setExternalDriver({ ...externalDriver, vehicle: e.target.value })}
                      placeholder="أ ب ج 1234"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Notes */}
          <div>
            <Label>ملاحظات (اختياري)</Label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full mt-2 p-3 border border-gray-300 rounded-lg"
              rows="3"
              placeholder="ملاحظات إضافية عن الشحنة..."
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-3 p-6 border-t border-gray-100 bg-gray-50">
          <Button variant="outline" onClick={onClose} disabled={loading}>
            إلغاء
          </Button>
          <Button 
            onClick={handleSubmit} 
            disabled={loading || totalSelected === 0}
            className="bg-blue-600 hover:bg-blue-700"
          >
            {loading ? 'جاري الإرسال...' : 'إرسال الشحنة'}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default DispatchShipmentModal;



