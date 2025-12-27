import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../App';
import { useToast } from '../ui/toast';
import axios from '../../config/axios/interceptors';
import {
  CreditCardIcon,
  MapPinIcon,
  TruckIcon,
  ShieldCheckIcon,
  PencilSquareIcon,
  MapIcon,
  CheckCircleIcon,
  DocumentTextIcon,
  // Added for saved address UI
} from '@heroicons/react/24/outline';

const CheckoutPage = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const mapRef = useRef(null);
  const mapContainerRef = useRef(null);

  const [cartItems, setCartItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [addresses, setAddresses] = useState([]);

  // حالة العنوان
  const [addressType, setAddressType] = useState('text'); // text, map, saved
  const [mapLocation, setMapLocation] = useState(null);
  const [mapLoading, setMapLoading] = useState(false);

  const [orderData, setOrderData] = useState({
    delivery_address_text: '',
    delivery_lat: null,
    delivery_lng: null,
    delivery_address_type: 'text',
    delivery_address_id: null,
    delivery_notes: '',
    payment_method: 'cash', // افتراضياً الدفع عند التوصيل
    customer_notes: ''
  });

  useEffect(() => {
    fetchCart();
    fetchAddresses();
  }, []);

  // تهيئة خريطة Google عند اختيار الخريطة
  useEffect(() => {
    if (addressType === 'map' && mapContainerRef.current && !mapRef.current) {
      initializeMap();
    }
  }, [addressType]);

  const initializeMap = () => {
    if (!window.google || !window.google.maps) {
      // تحميل Google Maps API
      const script = document.createElement('script');
      script.src = `https://maps.googleapis.com/maps/api/js?key=${process.env.REACT_APP_GOOGLE_MAPS_API_KEY || ''}&libraries=places&language=ar`;
      script.async = true;
      script.onload = () => createMap();
      document.head.appendChild(script);
    } else {
      createMap();
    }
  };

  const createMap = () => {
    if (!mapContainerRef.current) return;

    // موقع الرياض افتراضياً
    const defaultCenter = { lat: 24.7136, lng: 46.6753 };

    const map = new window.google.maps.Map(mapContainerRef.current, {
      center: defaultCenter,
      zoom: 12,
      mapTypeControl: false,
      fullscreenControl: true,
      streetViewControl: false,
    });

    // إضافة marker قابل للسحب
    const marker = new window.google.maps.Marker({
      position: defaultCenter,
      map: map,
      draggable: true,
      title: 'اسحب لتحديد موقعك'
    });

    // تحديث الموقع عند سحب الـ marker
    marker.addListener('dragend', () => {
      const position = marker.getPosition();
      updateMapLocation(position.lat(), position.lng());
    });

    // تحديث الموقع عند النقر على الخريطة
    map.addListener('click', (e) => {
      marker.setPosition(e.latLng);
      updateMapLocation(e.latLng.lat(), e.latLng.lng());
    });

    mapRef.current = { map, marker };

    // محاولة الحصول على الموقع الحالي
    if (navigator.geolocation) {
      setMapLoading(true);
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const pos = {
            lat: position.coords.latitude,
            lng: position.coords.longitude
          };
          map.setCenter(pos);
          map.setZoom(15);
          marker.setPosition(pos);
          updateMapLocation(pos.lat, pos.lng);
          setMapLoading(false);
        },
        () => {
          setMapLoading(false);
          // استخدام الموقع الافتراضي
        }
      );
    }
  };

  const updateMapLocation = async (lat, lng) => {
    setMapLocation({ lat, lng });
    setOrderData(prev => ({
      ...prev,
      delivery_lat: lat,
      delivery_lng: lng,
      delivery_address_type: 'map'
    }));

    // محاولة الحصول على العنوان من الإحداثيات (Reverse Geocoding)
    if (window.google && window.google.maps) {
      const geocoder = new window.google.maps.Geocoder();
      geocoder.geocode({ location: { lat, lng } }, (results, status) => {
        if (status === 'OK' && results[0]) {
          setOrderData(prev => ({
            ...prev,
            delivery_address_text: results[0].formatted_address
          }));
        }
      });
    }
  };

  const fetchAddresses = async () => {
    try {
      const response = await axios.get('/users/addresses');
      setAddresses(response.data || []);
    } catch (error) {
      console.error('Error fetching addresses:', error);
    }
  };

  const fetchCart = async () => {
    try {
      const response = await axios.get('/orders/cart');
      const items = response.data.items || [];

      if (items.length === 0) {
        toast.error(t('cart.emptyError'), t('checkout.emptyCartError'));
        navigate('/cart');
        return;
      }

      setCartItems(items);
    } catch (error) {
      console.error('Error fetching cart:', error);
      toast.error(t('toast.error'), t('cart.errorLoading'));
      navigate('/cart');
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setOrderData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const getTotalPrice = () => {
    return cartItems.reduce((total, item) => total + item.total_price, 0);
  };

  // Group items by vendor
  const getOrdersByVendor = () => {
    const ordersByVendor = {};

    cartItems.forEach(item => {
      const vendorId = item.product.vendor_id;
      if (!vendorId) {
        console.warn('Product missing vendor_id:', item.product);
        return;
      }
      if (!ordersByVendor[vendorId]) {
        ordersByVendor[vendorId] = {
          vendor_id: vendorId,
          items: [],
          total: 0
        };
      }

      ordersByVendor[vendorId].items.push({
        product_id: item.product.id,
        quantity: item.cart_item.quantity,
        price: item.product.price,
        name: item.product.name
      });

      ordersByVendor[vendorId].total += item.total_price;
    });

    return Object.values(ordersByVendor);
  };

  // التحقق من صحة العنوان
  const isAddressValid = () => {
    if (addressType === 'text') {
      return orderData.delivery_address_text && orderData.delivery_address_text.trim().length >= 10;
    } else if (addressType === 'map') {
      return orderData.delivery_lat && orderData.delivery_lng;
    } else if (addressType === 'saved') {
      return orderData.delivery_address_id;
    }
    return false;
  };

  const placeOrder = async () => {
    if (!isAddressValid()) {
      toast.error(t('checkout.addressRequired'), t('checkout.addressRequiredDesc'));
      return;
    }

    setProcessing(true);

    try {
      const checkoutPayload = {
        delivery_address_id: addressType === 'saved' ? orderData.delivery_address_id : null,
        delivery_address_text: orderData.delivery_address_text || '',
        delivery_lat: orderData.delivery_lat,
        delivery_lng: orderData.delivery_lng,
        delivery_address_type: addressType,
        delivery_type: 'standard',
        delivery_notes: orderData.delivery_notes || '',
        payment_method: orderData.payment_method || 'cash',
        customer_notes: orderData.customer_notes || ''
      };

      const response = await axios.post('/orders/checkout', checkoutPayload);

      if (response.data.success) {
        const { parent_order_id, parent_order_number, orders, payment_url } = response.data;

        toast.success(
          t('checkout.orderSuccess'),
          t('checkout.orderSuccessDesc', { count: orders.length })
        );

        if (payment_url) {
          window.location.href = payment_url;
        } else {
          navigate('/orders');
        }
      } else {
        throw new Error(response.data.error || t('checkout.orderError'));
      }

    } catch (error) {
      console.error('Error placing order:', error);
      const errorMessage = error.response?.data?.error || error.response?.data?.details || t('checkout.orderError');
      toast.error(t('checkout.orderError'), errorMessage);
    } finally {
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">{t('checkout.title')}</h1>
          <p className="text-gray-600 mt-2">{t('checkout.subtitle')}</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Order Form */}
          <div className="lg:col-span-2 space-y-6">
            {/* Delivery Address - New Design */}
            <div className="card">
              <div className="card-header">
                <h2 className="text-lg font-semibold text-gray-900 flex items-center">
                  <MapPinIcon className="h-5 w-5 ml-2" />
                  {t('checkout.deliveryAddress')}
                </h2>
              </div>
              <div className="card-body">
                {/* Address Type Selection */}
                <div className="grid grid-cols-3 gap-4 mb-6">
                  <button
                    type="button"
                    onClick={() => setAddressType('text')}
                    className={`flex flex-col items-center p-4 border-2 rounded-xl transition-all ${addressType === 'text'
                      ? 'border-blue-500 bg-blue-50'
                      : 'border-gray-200 hover:border-blue-300'}
                    `}
                  >
                    <PencilSquareIcon className={`h-8 w-8 mb-2 ${addressType === 'text' ? 'text-blue-600' : 'text-gray-400'}`} />
                    <span className={`font-medium ${addressType === 'text' ? 'text-blue-700' : 'text-gray-700'}`}>
                      {t('checkout.addressType.text')}
                    </span>
                    <span className="text-xs text-gray-500 mt-1">{t('checkout.addressType.textDesc')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAddressType('map')}
                    className={`flex flex-col items-center p-4 border-2 rounded-xl transition-all ${addressType === 'map'
                      ? 'border-blue-500 bg-blue-50'
                      : 'border-gray-200 hover:border-blue-300'}
                    `}
                  >
                    <MapIcon className={`h-8 w-8 mb-2 ${addressType === 'map' ? 'text-blue-600' : 'text-gray-400'}`} />
                    <span className={`font-medium ${addressType === 'map' ? 'text-blue-700' : 'text-gray-700'}`}>
                      {t('checkout.addressType.map')}
                    </span>
                    <span className="text-xs text-gray-500 mt-1">{t('checkout.addressType.mapDesc')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAddressType('saved')}
                    className={`flex flex-col items-center p-4 border-2 rounded-xl transition-all ${addressType === 'saved'
                      ? 'border-blue-500 bg-blue-50'
                      : 'border-gray-200 hover:border-blue-300'}
                    `}
                  >
                    <DocumentTextIcon className={`h-8 w-8 mb-2 ${addressType === 'saved' ? 'text-blue-600' : 'text-gray-400'}`} />
                    <span className={`font-medium ${addressType === 'saved' ? 'text-blue-700' : 'text-gray-700'}`}>
                      {t('checkout.addressType.saved')}
                    </span>
                    <span className="text-xs text-gray-500 mt-1">{t('checkout.addressType.savedDesc')}</span>
                  </button>
                </div>

                {/* Saved Addresses Selection */}
                {addressType === 'saved' && (
                  <div className="space-y-4">
                    {addresses.length === 0 ? (
                      <p className="text-gray-500">{t('checkout.noSavedAddresses')}</p>
                    ) : (
                      addresses.map((addr) => (
                        <label key={addr.id} className="flex items-center p-2 border rounded cursor-pointer">
                          <input
                            type="radio"
                            name="saved_address"
                            value={addr.id}
                            checked={orderData.delivery_address_id === addr.id}
                            onChange={() => setOrderData(prev => ({ ...prev, delivery_address_id: addr.id, delivery_address_type: 'saved' }))}
                            className="mr-2"
                          />
                          <span>{addr.full_address}</span>
                        </label>
                      ))
                    )}
                  </div>
                )}

                {/* Text Address Input */}
                {addressType === 'text' && (
                  <div className="space-y-4">
                    <div>
                      <label htmlFor="delivery_address_text" className="block text-sm font-medium text-gray-700 mb-2">
                        {t('checkout.fullAddress')} *
                      </label>
                      <textarea
                        id="delivery_address_text"
                        name="delivery_address_text"
                        rows={3}
                        value={orderData.delivery_address_text}
                        onChange={handleInputChange}
                        className="input-field"
                        placeholder={t('checkout.addressPlaceholder')}
                        required
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        {t('checkout.addressHint')}
                      </p>
                    </div>

                    {orderData.delivery_address_text && orderData.delivery_address_text.length >= 10 && (
                      <div className="flex items-center text-green-600 text-sm">
                        <CheckCircleIcon className="h-5 w-5 ml-1" />
                        {t('checkout.addressSuccess')}
                      </div>
                    )}
                  </div>
                )}

                {/* Map Address Input */}
                {addressType === 'map' && (
                  <div className="space-y-4">
                    <div
                      ref={mapContainerRef}
                      className="w-full h-64 rounded-lg border border-gray-300 bg-gray-100"
                    >
                      {mapLoading && (
                        <div className="flex items-center justify-center h-full">
                          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                          <span className="mr-2 text-gray-600">{t('checkout.locatingPosition')}</span>
                        </div>
                      )}
                    </div>

                    {mapLocation && (
                      <div className="p-3 bg-green-50 rounded-lg border border-green-200">
                        <div className="flex items-center text-green-700 mb-2">
                          <CheckCircleIcon className="h-5 w-5 ml-1" />
                          {t('checkout.locationSuccess')}
                        </div>
                        {orderData.delivery_address_text && (
                          <p className="text-sm text-gray-600">{orderData.delivery_address_text}</p>
                        )}
                      </div>
                    )}

                    <p className="text-xs text-gray-500 flex items-center gap-1">
                      <MapPinIcon className="h-4 w-4" />
                      <span>{t('checkout.mapHint')}</span>
                    </p>
                  </div>
                )}

                {/* Delivery Notes */}
                <div className="mt-4">
                  <label htmlFor="delivery_notes" className="block text-sm font-medium text-gray-700 mb-2">
                    {t('checkout.deliveryNotes')} ({t('checkout.optional')})
                  </label>
                  <textarea
                    id="delivery_notes"
                    name="delivery_notes"
                    rows={2}
                    value={orderData.delivery_notes}
                    onChange={handleInputChange}
                    className="input-field"
                    placeholder={t('checkout.deliveryNotesPlaceholder')}
                  />
                </div>
              </div>
            </div>

            {/* Payment Method */}
            <div className="card">
              <div className="card-header">
                <h2 className="text-lg font-semibold text-gray-900 flex items-center">
                  <CreditCardIcon className="h-5 w-5 ml-2" />
                  {t('checkout.paymentMethod')}
                </h2>
              </div>
              <div className="card-body">
                <div className="space-y-3">
                  <label className="flex items-center p-4 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50">
                    <input
                      type="radio"
                      name="payment_method"
                      value="cash"
                      checked={orderData.payment_method === 'cash'}
                      onChange={handleInputChange}
                      className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300"
                    />
                    <div className="mr-3">
                      <div className="font-medium text-gray-900">{t('checkout.cashOnDelivery')}</div>
                      <div className="text-sm text-gray-500">{t('checkout.cashOnDeliveryDesc')}</div>
                    </div>
                  </label>

                  <label className="flex items-center p-4 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50">
                    <input
                      type="radio"
                      name="payment_method"
                      value="card"
                      checked={orderData.payment_method === 'card'}
                      onChange={handleInputChange}
                      className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300"
                    />
                    <div className="mr-3">
                      <div className="font-medium text-gray-900">{t('checkout.cardPayment')}</div>
                      <div className="text-sm text-gray-500">{t('checkout.cardPaymentDesc')}</div>
                    </div>
                  </label>
                </div>
              </div>
            </div>

            {/* Order Summary by Supplier */}
            <div className="card">
              <div className="card-header">
                <h2 className="text-lg font-semibold text-gray-900">{t('checkout.orderDetails')}</h2>
              </div>
              <div className="card-body">
                <div className="space-y-6">
                  {getOrdersByVendor().map((orderGroup, index) => (
                    <div key={orderGroup.vendor_id} className="border border-gray-200 rounded-lg p-4">
                      <h3 className="font-semibold text-gray-900 mb-3">
                        {t('checkout.orderNumber')} #{index + 1} - {orderGroup.total} {t('products.sar')}
                      </h3>
                      <div className="space-y-2">
                        {orderGroup.items.map((item, itemIndex) => (
                          <div key={itemIndex} className="flex justify-between text-sm">
                            <span>{item.name} × {item.quantity}</span>
                            <span>{item.price * item.quantity} {t('products.sar')}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-6 p-4 bg-gray-50 rounded-lg">
                  <p className="text-sm text-gray-600 mb-2">
                    <strong>{t('common.note')}:</strong> {t('checkout.multiVendorNote')}
                  </p>
                  <p className="text-sm text-gray-600">
                    {t('checkout.multiVendorDeliveryNote')}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Order Summary Sidebar */}
          <div className="lg:col-span-1">
            <div className="card sticky top-4">
              <div className="card-header">
                <h2 className="text-lg font-semibold text-gray-900">{t('checkout.orderSummary')}</h2>
              </div>
              <div className="card-body">
                <div className="space-y-4">
                  <div className="flex justify-between">
                    <span className="text-gray-600">{t('checkout.productsCount')}:</span>
                    <span className="font-semibold">{cartItems.length}</span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-gray-600">{t('cart.subtotal')}:</span>
                    <span className="font-semibold">{getTotalPrice()} {t('products.sar')}</span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-gray-600">{t('cart.shipping')}:</span>
                    <span className="font-semibold">{t('checkout.freeShipping')}</span>
                  </div>

                  <hr className="border-gray-200" />

                  <div className="flex justify-between text-lg">
                    <span className="font-bold">{t('cart.total')}:</span>
                    <span className="font-bold text-blue-600">{getTotalPrice()} {t('products.sar')}</span>
                  </div>
                </div>

                <button
                  onClick={placeOrder}
                  disabled={processing || !isAddressValid()}
                  className="w-full btn-primary mt-6 flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {processing ? (
                    <div className="flex items-center">
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white ml-2"></div>
                      {t('checkout.processing')}
                    </div>
                  ) : (
                    t('checkout.confirmOrder')
                  )}
                </button>

                {/* Info about ParentOrder */}
                <div className="mt-4 p-3 bg-blue-50 rounded-lg">
                  <p className="text-xs text-blue-800">
                    {t('checkout.parentOrderNote')}
                  </p>
                </div>

                {/* Trust Badges */}
                <div className="mt-6 grid grid-cols-2 gap-4 text-center">
                  <div className="text-center">
                    <ShieldCheckIcon className="h-6 w-6 text-green-500 mx-auto mb-1" />
                    <p className="text-xs text-gray-600">{t('cart.securePayment')}</p>
                  </div>
                  <div className="text-center">
                    <TruckIcon className="h-6 w-6 text-blue-500 mx-auto mb-1" />
                    <p className="text-xs text-gray-600">{t('cart.fastDelivery')}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CheckoutPage;
