import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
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
  CheckCircleIcon
} from '@heroicons/react/24/outline';

const CheckoutPage = () => {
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
      // TODO: استبدال هذا بـ API endpoint فعلي لجلب العناوين
      // const response = await axios.get('/users/addresses');
      // setAddresses(response.data);
    } catch (error) {
      console.error('Error fetching addresses:', error);
    }
  };

  const fetchCart = async () => {
    try {
      const response = await axios.get('/orders/cart');
      const items = response.data.items || [];
      
      if (items.length === 0) {
        toast.error('السلة فارغة', 'لا يمكن إتمام الطلب بسلة فارغة');
        navigate('/cart');
        return;
      }
      
      setCartItems(items);
    } catch (error) {
      console.error('Error fetching cart:', error);
      toast.error('خطأ', 'حدث خطأ في تحميل السلة');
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
      toast.error('عنوان مطلوب', 'يرجى إدخال عنوان التوصيل');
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
          'تم إنشاء الطلبات بنجاح',
          `تم إنشاء ${orders.length} طلب تحت الطلب الرئيسي #${parent_order_number}`
        );
        
        if (payment_url) {
          window.location.href = payment_url;
        } else {
          navigate('/orders');
        }
      } else {
        throw new Error(response.data.error || 'فشل إنشاء الطلبات');
      }
      
    } catch (error) {
      console.error('Error placing order:', error);
      const errorMessage = error.response?.data?.error || error.response?.data?.details || 'حدث خطأ أثناء إنشاء الطلب';
      toast.error('خطأ في الطلب', errorMessage);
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
          <h1 className="text-3xl font-bold text-gray-900">إكمال الطلب</h1>
          <p className="text-gray-600 mt-2">راجع تفاصيل طلبك قبل الإكمال</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Order Form */}
          <div className="lg:col-span-2 space-y-6">
            {/* Delivery Address - New Design */}
            <div className="card">
              <div className="card-header">
                <h2 className="text-lg font-semibold text-gray-900 flex items-center">
                  <MapPinIcon className="h-5 w-5 ml-2" />
                  عنوان التوصيل
                </h2>
              </div>
              <div className="card-body">
                {/* Address Type Selection */}
                <div className="grid grid-cols-2 gap-4 mb-6">
                  <button
                    type="button"
                    onClick={() => setAddressType('text')}
                    className={`flex flex-col items-center p-4 border-2 rounded-xl transition-all ${
                      addressType === 'text'
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-blue-300'
                    }`}
                  >
                    <PencilSquareIcon className={`h-8 w-8 mb-2 ${addressType === 'text' ? 'text-blue-600' : 'text-gray-400'}`} />
                    <span className={`font-medium ${addressType === 'text' ? 'text-blue-700' : 'text-gray-700'}`}>
                      كتابة العنوان
                    </span>
                    <span className="text-xs text-gray-500 mt-1">أدخل العنوان يدوياً</span>
                  </button>
                  
                  <button
                    type="button"
                    onClick={() => setAddressType('map')}
                    className={`flex flex-col items-center p-4 border-2 rounded-xl transition-all ${
                      addressType === 'map'
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-blue-300'
                    }`}
                  >
                    <MapIcon className={`h-8 w-8 mb-2 ${addressType === 'map' ? 'text-blue-600' : 'text-gray-400'}`} />
                    <span className={`font-medium ${addressType === 'map' ? 'text-blue-700' : 'text-gray-700'}`}>
                      تحديد على الخريطة
                    </span>
                    <span className="text-xs text-gray-500 mt-1">حدد موقعك بدقة</span>
                  </button>
                </div>
                
                {/* Text Address Input */}
                {addressType === 'text' && (
                  <div className="space-y-4">
                    <div>
                      <label htmlFor="delivery_address_text" className="block text-sm font-medium text-gray-700 mb-2">
                        العنوان الكامل *
                      </label>
                      <textarea
                        id="delivery_address_text"
                        name="delivery_address_text"
                        rows={3}
                        value={orderData.delivery_address_text}
                        onChange={handleInputChange}
                        className="input-field"
                        placeholder="مثال: الرياض، حي النخيل، شارع الملك فهد، مبنى 15، شقة 3"
                        required
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        يرجى كتابة العنوان بالتفصيل لضمان وصول الطلب
                      </p>
                    </div>
                    
                    {orderData.delivery_address_text && orderData.delivery_address_text.length >= 10 && (
                      <div className="flex items-center text-green-600 text-sm">
                        <CheckCircleIcon className="h-5 w-5 ml-1" />
                        تم إدخال العنوان بنجاح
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
                          <span className="mr-2 text-gray-600">جاري تحديد موقعك...</span>
                        </div>
                      )}
                    </div>
                    
                    {mapLocation && (
                      <div className="p-3 bg-green-50 rounded-lg border border-green-200">
                        <div className="flex items-center text-green-700 mb-2">
                          <CheckCircleIcon className="h-5 w-5 ml-1" />
                          تم تحديد الموقع بنجاح
                        </div>
                        {orderData.delivery_address_text && (
                          <p className="text-sm text-gray-600">{orderData.delivery_address_text}</p>
                        )}
                      </div>
                    )}
                    
                    <p className="text-xs text-gray-500 flex items-center gap-1">
                      <MapPinIcon className="h-4 w-4" />
                      <span>انقر على الخريطة أو اسحب العلامة لتحديد موقعك بدقة</span>
                    </p>
                  </div>
                )}
                
                {/* Delivery Notes */}
                <div className="mt-4">
                  <label htmlFor="delivery_notes" className="block text-sm font-medium text-gray-700 mb-2">
                    ملاحظات التوصيل (اختياري)
                  </label>
                  <textarea
                    id="delivery_notes"
                    name="delivery_notes"
                    rows={2}
                    value={orderData.delivery_notes}
                    onChange={handleInputChange}
                    className="input-field"
                    placeholder="أي ملاحظات خاصة للمورد أو سائق التوصيل"
                  />
                </div>
              </div>
            </div>

            {/* Payment Method */}
            <div className="card">
              <div className="card-header">
                <h2 className="text-lg font-semibold text-gray-900 flex items-center">
                  <CreditCardIcon className="h-5 w-5 ml-2" />
                  طريقة الدفع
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
                      <div className="font-medium text-gray-900">الدفع عند التوصيل</div>
                      <div className="text-sm text-gray-500">ادفع نقداً عند استلام الطلب</div>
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
                      <div className="font-medium text-gray-900">الدفع الإلكتروني</div>
                      <div className="text-sm text-gray-500">بطاقة ائتمان / مدى / Apple Pay</div>
                    </div>
                  </label>
                </div>
              </div>
            </div>

            {/* Order Summary by Supplier */}
            <div className="card">
              <div className="card-header">
                <h2 className="text-lg font-semibold text-gray-900">تفاصيل الطلب</h2>
              </div>
              <div className="card-body">
                <div className="space-y-6">
                  {getOrdersByVendor().map((orderGroup, index) => (
                    <div key={orderGroup.vendor_id} className="border border-gray-200 rounded-lg p-4">
                      <h3 className="font-semibold text-gray-900 mb-3">
                        طلب #{index + 1} - {orderGroup.total} ر.س
                      </h3>
                      <div className="space-y-2">
                        {orderGroup.items.map((item, itemIndex) => (
                          <div key={itemIndex} className="flex justify-between text-sm">
                            <span>{item.name} × {item.quantity}</span>
                            <span>{item.price * item.quantity} ر.س</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                
                <div className="mt-6 p-4 bg-gray-50 rounded-lg">
                  <p className="text-sm text-gray-600 mb-2">
                    <strong>ملاحظة:</strong> نظراً لوجود منتجات من موردين مختلفين، سيتم إنشاء طلبات منفصلة لكل مورد.
                  </p>
                  <p className="text-sm text-gray-600">
                    يمكن أن تصل الطلبات في أوقات مختلفة حسب المورد.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Order Summary Sidebar */}
          <div className="lg:col-span-1">
            <div className="card sticky top-4">
              <div className="card-header">
                <h2 className="text-lg font-semibold text-gray-900">ملخص الطلب</h2>
              </div>
              <div className="card-body">
                <div className="space-y-4">
                  <div className="flex justify-between">
                    <span className="text-gray-600">عدد المنتجات:</span>
                    <span className="font-semibold">{cartItems.length}</span>
                  </div>
                  
                  <div className="flex justify-between">
                    <span className="text-gray-600">المجموع الفرعي:</span>
                    <span className="font-semibold">{getTotalPrice()} ر.س</span>
                  </div>
                  
                  <div className="flex justify-between">
                    <span className="text-gray-600">الشحن:</span>
                    <span className="font-semibold">مجاني</span>
                  </div>
                  
                  <hr className="border-gray-200" />
                  
                  <div className="flex justify-between text-lg">
                    <span className="font-bold">المجموع:</span>
                    <span className="font-bold text-blue-600">{getTotalPrice()} ر.س</span>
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
                      جاري إنشاء الطلبات...
                    </div>
                  ) : (
                    'تأكيد الطلب'
                  )}
                </button>
                
                {/* Info about ParentOrder */}
                <div className="mt-4 p-3 bg-blue-50 rounded-lg">
                  <p className="text-xs text-blue-800">
                    <strong>ملاحظة:</strong> سيتم إنشاء طلب رئيسي واحد يضم جميع الطلبات من الموردين المختلفين.
                    يمكنك متابعة جميع الطلبات من صفحة الطلبات.
                  </p>
                </div>

                {/* Trust Badges */}
                <div className="mt-6 grid grid-cols-2 gap-4 text-center">
                  <div className="text-center">
                    <ShieldCheckIcon className="h-6 w-6 text-green-500 mx-auto mb-1" />
                    <p className="text-xs text-gray-600">دفع آمن</p>
                  </div>
                  <div className="text-center">
                    <TruckIcon className="h-6 w-6 text-blue-500 mx-auto mb-1" />
                    <p className="text-xs text-gray-600">توصيل سريع</p>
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
