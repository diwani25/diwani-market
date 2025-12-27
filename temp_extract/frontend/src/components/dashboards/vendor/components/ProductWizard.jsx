/**
 * معالج إضافة المنتجات الذكي - منصة ديواني
 * ===========================================
 * واجهة احترافية وذكية لإضافة المنتجات بطرق متعددة
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useToast } from '../../../ui/toast';
import axios from '../../../../config/axios/interceptors';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../../../ui/dialog';
import { Button } from '../../../ui/button';
import { Input } from '../../../ui/input';
import { cn } from '../../../../lib/utils';

// Icons
import {
  MagnifyingGlassIcon,
  PhotoIcon,
  DocumentDuplicateIcon,
  CheckCircleIcon,
  XMarkIcon,
  ArrowRightIcon,
  ArrowLeftIcon,
  SparklesIcon,
  TableCellsIcon,
  CloudArrowUpIcon,
  CameraIcon,
  DocumentArrowDownIcon,
  CubeIcon
} from '@heroicons/react/24/outline';

// Custom hook for debouncing
const useDebounce = (value, delay) => {
  const [debouncedValue, setDebouncedValue] = useState(value);
  
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);
    
    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);
  
  return debouncedValue;
};

// طرق إضافة المنتجات
const METHODS = [
  {
    id: 'catalog',
    title: 'من الكتالوج الموحد',
    description: 'اختر منتج قياسي من الكتالوج (أسرع طريقة)',
    icon: SparklesIcon,
    gradient: 'from-blue-500 to-blue-600',
    bgColor: 'bg-blue-50',
    borderColor: 'border-blue-200 hover:border-blue-400',
    iconBg: 'bg-blue-100',
    iconColor: 'text-blue-600'
  },
  {
    id: 'template',
    title: 'باستخدام القوالب',
    description: 'استخدم القوالب الديناميكية لإضافة منتج مخصص',
    icon: DocumentDuplicateIcon,
    gradient: 'from-purple-500 to-purple-600',
    bgColor: 'bg-purple-50',
    borderColor: 'border-purple-200 hover:border-purple-400',
    iconBg: 'bg-purple-100',
    iconColor: 'text-purple-600'
  },
  {
    id: 'ai_scan',
    title: 'التصوير الذكي',
    description: 'صوّر المنتج واستخرج المواصفات تلقائياً بالذكاء الاصطناعي',
    icon: CameraIcon,
    gradient: 'from-green-500 to-green-600',
    bgColor: 'bg-green-50',
    borderColor: 'border-green-200 hover:border-green-400',
    iconBg: 'bg-green-100',
    iconColor: 'text-green-600'
  },
  {
    id: 'excel',
    title: 'استيراد من Excel',
    description: 'ارفع ملف Excel لإضافة منتجات متعددة دفعة واحدة',
    icon: TableCellsIcon,
    gradient: 'from-orange-500 to-orange-600',
    bgColor: 'bg-orange-50',
    borderColor: 'border-orange-200 hover:border-orange-400',
    iconBg: 'bg-orange-100',
    iconColor: 'text-orange-600'
  },
  {
    id: 'manual',
    title: 'إضافة يدوية',
    description: 'أضف منتج جديد بإدخال جميع البيانات يدوياً',
    icon: CubeIcon,
    gradient: 'from-gray-500 to-gray-600',
    bgColor: 'bg-gray-50',
    borderColor: 'border-gray-200 hover:border-gray-400',
    iconBg: 'bg-gray-100',
    iconColor: 'text-gray-600'
  }
];

const ProductWizard = ({ onComplete, onCancel }) => {
  const { toast } = useToast();
  const fileInputRef = useRef(null);
  const imageInputRef = useRef(null);
  
  // حالة المعالج
  const [step, setStep] = useState(1);
  const [method, setMethod] = useState(null);
  
  // بيانات المنتج
  const [productData, setProductData] = useState({
    name: '',
    name_en: '',
    price: '',
    stock_quantity: '',
    description: '',
    category_id: '',
    sku: '',
    unit: 'piece',
    min_quantity: '1',
    attributes: {},
  });
  
  // بيانات الكتالوج
  const [masterProducts, setMasterProducts] = useState([]);
  const [selectedMasterProduct, setSelectedMasterProduct] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  
  // Debounced search
  const debouncedSearchQuery = useDebounce(searchQuery, 300);
  
  // بيانات القوالب
  const [categories, setCategories] = useState([]);
  const [categoryAttributes, setCategoryAttributes] = useState([]);
  
  // Excel
  const [excelFile, setExcelFile] = useState(null);
  const [importResult, setImportResult] = useState(null);
  
  // AI Scan
  const [scanImage, setScanImage] = useState(null);
  const [scanPreview, setScanPreview] = useState(null);
  const [scanResult, setScanResult] = useState(null);

  // وحدات القياس
  const UNITS = [
    { value: 'piece', label: 'قطعة' },
    { value: 'kg', label: 'كجم' },
    { value: 'ton', label: 'طن' },
    { value: 'meter', label: 'متر' },
    { value: 'sqm', label: 'متر مربع' },
    { value: 'cbm', label: 'متر مكعب' },
    { value: 'bag', label: 'كيس' },
    { value: 'box', label: 'صندوق' },
    { value: 'pallet', label: 'طبلية' }
  ];
  
  // =============================================
  // البحث في الكتالوج
  // =============================================
  
  const searchMasterProducts = useCallback(async (query) => {
    if (!query || !query.trim()) {
      setMasterProducts([]);
      return;
    }
    
    setLoading(true);
    try {
      const response = await axios.get('/products/master-products/search', {
        params: { query: query.trim(), limit: 20 },
      });
      setMasterProducts(response.data);
    } catch (error) {
      console.error('Error searching master products:', error);
      toast.error('خطأ', 'حدث خطأ في البحث');
    } finally {
      setLoading(false);
    }
  }, [toast]);
  
  useEffect(() => {
    if ((method === 'catalog' || method === 'clone') && step === 2) {
      searchMasterProducts(debouncedSearchQuery);
    }
  }, [method, step, debouncedSearchQuery, searchMasterProducts]);
  
  const handleSelectMasterProduct = async (masterProduct) => {
    setSelectedMasterProduct(masterProduct);
    
    try {
      const response = await axios.get(`/products/master-products/${masterProduct.id}`);
      const details = response.data;
      
      setProductData(prev => ({
        ...prev,
        name: details.name,
        name_en: details.name_en || '',
        description: details.description || '',
        category_id: details.category?.id || '',
      }));
      
      setStep(3);
    } catch (error) {
      console.error('Error fetching master product details:', error);
      toast.error('خطأ', 'حدث خطأ في جلب تفاصيل المنتج');
    }
  };
  
  // =============================================
  // القوالب الديناميكية
  // =============================================
  
  useEffect(() => {
    if (method === 'template') {
      fetchCategories();
    }
  }, [method]);
  
  const fetchCategories = async () => {
    try {
      const response = await axios.get('/products/categories');
      setCategories(response.data);
    } catch (error) {
      console.error('Error fetching categories:', error);
    }
  };
  
  const handleCategorySelect = async (categoryId) => {
    setProductData(prev => ({ ...prev, category_id: categoryId }));
    
    try {
      const response = await axios.get(`/products/categories/${categoryId}/attributes`);
      setCategoryAttributes(response.data);
      setStep(3);
    } catch (error) {
      console.error('Error fetching category attributes:', error);
      toast.error('خطأ', 'حدث خطأ في جلب السمات');
    }
  };
  
  // =============================================
  // Excel Import
  // =============================================
  
  const handleExcelFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setExcelFile(file);
    }
  };
  
  const handleDownloadTemplate = async () => {
    try {
      const response = await axios.get('/products/vendor/products/import/template', {
        responseType: 'blob',
      });
      
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'products_template.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();
      
      toast.success('تم', 'تم تحميل القالب');
    } catch (error) {
      console.error('Error downloading template:', error);
      toast.error('خطأ', 'حدث خطأ في تحميل القالب');
    }
  };
  
  const handleExcelImport = async () => {
    if (!excelFile) {
      toast.error('خطأ', 'يرجى اختيار ملف');
      return;
    }
    
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('file', excelFile);
      
      const response = await axios.post('/products/vendor/products/import/excel', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      
      setImportResult(response.data);
      
      if (response.data.success) {
        toast.success('تم بنجاح', `تم استيراد ${response.data.imported_count} منتج`);
      }
    } catch (error) {
      console.error('Error importing Excel:', error);
      toast.error('خطأ', 'حدث خطأ في استيراد الملف');
    } finally {
      setLoading(false);
    }
  };
  
  // =============================================
  // AI Scan
  // =============================================
  
  const handleImageSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      setScanImage(file);
      setScanPreview(URL.createObjectURL(file));
      setScanResult(null);
    }
  };
  
  const handleAIScan = async () => {
    if (!scanImage) {
      toast.error('خطأ', 'يرجى اختيار صورة');
      return;
    }
    
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('image', scanImage);
      
      const response = await axios.post('/products/vendor/products/scan/ai', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      
      if (response.data.success) {
        setScanResult(response.data.data);
        setProductData(prev => ({
          ...prev,
          name: response.data.data.name || '',
          description: response.data.data.description || '',
        }));
        toast.success('تم المسح', 'تم استخراج بيانات المنتج');
        setStep(3);
      } else {
        toast.error('خطأ', response.data.error || 'فشل المسح');
      }
    } catch (error) {
      console.error('Error scanning product:', error);
      toast.error('خطأ', 'حدث خطأ في المسح. تأكد من جودة الصورة وحاول مرة أخرى');
    } finally {
      setLoading(false);
    }
  };
  
  // =============================================
  // حفظ المنتج
  // =============================================
  
  const handleSubmit = async () => {
    // التحقق من البيانات المطلوبة
    if (!productData.name || !productData.price) {
      toast.error('خطأ', 'يرجى إدخال الاسم والسعر');
      return;
    }
    
    const price = parseFloat(productData.price);
    if (isNaN(price) || price <= 0) {
      toast.error('خطأ', 'يرجى إدخال سعر صحيح');
      return;
    }
    
    setLoading(true);
    try {
      let response;
      
      if (method === 'catalog' && selectedMasterProduct) {
        // إنشاء من الكتالوج
        const createResponse = await axios.post('/products/vendor/products', {
          name: productData.name,
          name_en: productData.name_en || undefined,
          price: price,
          stock_quantity: parseFloat(productData.stock_quantity) || 0,
          description: productData.description,
          category_id: productData.category_id || undefined,
          unit: productData.unit,
          min_quantity: parseFloat(productData.min_quantity) || 1,
          sku: productData.sku || undefined,
        });
        
        // ربط بالمنتج الرئيسي
        await axios.post(`/products/vendor/products/${createResponse.data.id}/link-master`, {
          master_product_id: selectedMasterProduct.id,
          auto_sync: true,
        });
        
        response = createResponse;
      } else if (method === 'template') {
        // إنشاء من القوالب
        response = await axios.post('/products/vendor/products/create-from-attributes', {
          category_id: productData.category_id,
          name: productData.name,
          name_en: productData.name_en || undefined,
          price: price,
          attributes: productData.attributes,
          stock_quantity: parseFloat(productData.stock_quantity) || 0,
          description: productData.description,
          unit: productData.unit,
          min_quantity: parseFloat(productData.min_quantity) || 1,
        });
      } else {
        // إنشاء عادي
        response = await axios.post('/products/vendor/products', {
          name: productData.name,
          name_en: productData.name_en || undefined,
          price: price,
          stock_quantity: parseFloat(productData.stock_quantity) || 0,
          description: productData.description,
          category_id: productData.category_id || undefined,
          unit: productData.unit,
          min_quantity: parseFloat(productData.min_quantity) || 1,
          sku: productData.sku || undefined,
        });
      }
      
      toast.success('تم بنجاح', 'تم إنشاء المنتج بنجاح');
      onComplete?.(response?.data);
    } catch (error) {
      console.error('Error creating product:', error);
      toast.error('خطأ', error.response?.data?.detail || 'حدث خطأ في إنشاء المنتج');
    } finally {
      setLoading(false);
    }
  };
  
  // =============================================
  // تحديد عنوان الخطوة
  // =============================================
  const getStepTitle = () => {
    if (step === 1) return 'اختر طريقة إضافة المنتج';
    if (step === 2) {
      if (method === 'catalog') return 'ابحث في الكتالوج الموحد';
      if (method === 'template') return 'اختر الفئة';
      if (method === 'excel') return 'استيراد من Excel';
      if (method === 'ai_scan') return 'التصوير الذكي';
      if (method === 'manual') return 'بيانات المنتج';
    }
    return 'أكمل بيانات المنتج';
  };
  
  // =============================================
  // Render
  // =============================================
  
  return (
    <Dialog open={true} onOpenChange={(open) => !open && onCancel?.()}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <DialogHeader className="pb-4 border-b shrink-0">
          <DialogTitle className="text-2xl font-bold text-gray-900">
            إضافة منتج جديد
          </DialogTitle>
          <DialogDescription className="text-gray-600">
            {getStepTitle()}
          </DialogDescription>
          
          {/* Progress Steps */}
          <div className="flex items-center justify-center pt-4">
            {[1, 2, 3].map((s, idx) => (
              <React.Fragment key={s}>
                <div
                  className={cn(
                    "w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm transition-all",
                    s < step && "bg-green-500 text-white",
                    s === step && "bg-blue-600 text-white shadow-lg shadow-blue-200",
                    s > step && "bg-gray-100 text-gray-400"
                  )}
                >
                  {s < step ? <CheckCircleIcon className="h-6 w-6" /> : s}
                </div>
                {idx < 2 && (
                  <div className={cn(
                    "h-1 w-16 mx-2 rounded-full transition-all",
                    s < step ? "bg-green-500" : "bg-gray-200"
                  )} />
                )}
              </React.Fragment>
            ))}
          </div>
        </DialogHeader>
        
        {/* Content - Scrollable */}
        <div className="flex-1 overflow-y-auto py-6 px-1">
          {/* الخطوة 1: اختيار الطريقة */}
          {step === 1 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {METHODS.map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    onClick={() => {
                      setMethod(m.id);
                      if (m.id === 'manual') {
                        setStep(3);
                      } else {
                        setStep(2);
                      }
                    }}
                    className={cn(
                      "group p-5 rounded-xl border-2 transition-all text-right",
                      "hover:shadow-lg hover:scale-[1.02]",
                      m.borderColor
                    )}
                  >
                    <div className="flex items-start gap-4">
                      <div className={cn("p-3 rounded-xl transition-colors", m.iconBg, "group-hover:scale-110")}>
                        <Icon className={cn("h-7 w-7", m.iconColor)} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-bold text-gray-900 mb-1 text-base">{m.title}</h3>
                        <p className="text-sm text-gray-500 leading-relaxed">{m.description}</p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
          
          {/* الخطوة 2: البحث في الكتالوج */}
          {step === 2 && method === 'catalog' && (
            <div className="space-y-6">
              <div className="relative">
                <MagnifyingGlassIcon className="absolute right-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                <Input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث عن منتج (مثال: بلك، أسمنت، حديد...)"
                  className="pr-12 py-6 text-lg"
                  autoFocus
                />
              </div>
              
              {loading ? (
                <div className="text-center py-16">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
                  <p className="mt-4 text-gray-600">جاري البحث...</p>
                </div>
              ) : masterProducts.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[400px] overflow-y-auto pr-2">
                  {masterProducts.map((product) => (
                    <button
                      key={product.id}
                      onClick={() => handleSelectMasterProduct(product)}
                      className="p-4 border-2 border-gray-200 rounded-xl hover:border-blue-400 hover:shadow-md transition-all text-right group"
                    >
                      <div className="flex items-center gap-4">
                        {product.image ? (
                          <img src={product.image} alt={product.name} className="w-16 h-16 object-cover rounded-lg" />
                        ) : (
                          <div className="w-16 h-16 bg-gray-100 rounded-lg flex items-center justify-center">
                            <CubeIcon className="h-8 w-8 text-gray-400" />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <h4 className="font-semibold text-gray-900 truncate">{product.name}</h4>
                          {product.brand && <p className="text-sm text-gray-500">الماركة: {product.brand}</p>}
                          {product.category && <p className="text-xs text-blue-600">{product.category}</p>}
                        </div>
                        <ArrowLeftIcon className="h-5 w-5 text-gray-400 group-hover:text-blue-600 transition-colors" />
                      </div>
                    </button>
                  ))}
                </div>
              ) : searchQuery ? (
                <div className="text-center py-16 bg-gray-50 rounded-xl">
                  <MagnifyingGlassIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-600 font-medium">لم يتم العثور على منتجات</p>
                  <p className="text-gray-400 text-sm mt-2">جرب كلمات بحث مختلفة</p>
                </div>
              ) : (
                <div className="text-center py-16 bg-gradient-to-br from-blue-50 to-white rounded-xl border border-blue-100">
                  <SparklesIcon className="h-16 w-16 text-blue-400 mx-auto mb-4" />
                  <p className="text-gray-700 font-medium text-lg">ابدأ بالبحث عن منتج</p>
                  <p className="text-gray-500 text-sm mt-2">اكتب اسم المنتج أو الفئة للبحث في الكتالوج</p>
                </div>
              )}
            </div>
          )}
          
          {/* الخطوة 2: اختيار الفئة للقوالب */}
          {step === 2 && method === 'template' && (
            <div className="space-y-4">
              <p className="text-gray-600 mb-6">اختر فئة المنتج لعرض القوالب والسمات المتاحة</p>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {categories.map((category) => (
                  <button
                    key={category.id}
                    onClick={() => handleCategorySelect(category.id)}
                    className="p-5 border-2 border-gray-200 rounded-xl hover:border-purple-400 hover:shadow-md transition-all text-center group"
                  >
                    <div className="w-12 h-12 bg-purple-100 rounded-xl mx-auto mb-3 flex items-center justify-center group-hover:bg-purple-200 transition-colors">
                      <CubeIcon className="h-6 w-6 text-purple-600" />
                    </div>
                    <h4 className="font-semibold text-gray-900">{category.name}</h4>
                    {category.products_count > 0 && (
                      <p className="text-xs text-gray-500 mt-1">{category.products_count} منتج</p>
                    )}
                  </button>
                ))}
              </div>
              
              {categories.length === 0 && (
                <div className="text-center py-12 bg-gray-50 rounded-xl">
                  <p className="text-gray-500">لا توجد فئات متاحة</p>
                </div>
              )}
            </div>
          )}
          
          {/* الخطوة 2: استيراد Excel */}
          {step === 2 && method === 'excel' && (
            <div className="space-y-6">
              <div className="bg-orange-50 border border-orange-200 rounded-xl p-6">
                <div className="flex items-center gap-3 mb-4">
                  <TableCellsIcon className="h-8 w-8 text-orange-600" />
                  <div>
                    <h3 className="font-bold text-orange-900">استيراد المنتجات من Excel</h3>
                    <p className="text-sm text-orange-700">أضف منتجات متعددة بسرعة</p>
                  </div>
                </div>
                
                <div className="space-y-4">
                  {/* تحميل القالب */}
                  <Button
                    variant="outline"
                    onClick={handleDownloadTemplate}
                    className="w-full justify-center gap-3 py-6 border-dashed border-2"
                  >
                    <DocumentArrowDownIcon className="h-6 w-6" />
                    <span>تحميل قالب Excel</span>
                  </Button>
                  
                  {/* رفع الملف */}
                  <div className="relative">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      onChange={handleExcelFileChange}
                      className="hidden"
                    />
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full flex flex-col items-center justify-center gap-4 p-10 border-2 border-dashed border-gray-300 rounded-xl hover:bg-gray-50 hover:border-gray-400 transition-all"
                    >
                      <CloudArrowUpIcon className="h-16 w-16 text-gray-400" />
                      <div className="text-center">
                        <p className="text-gray-700 font-medium">
                          {excelFile ? excelFile.name : 'اختر ملف Excel أو CSV'}
                        </p>
                        <p className="text-sm text-gray-500 mt-1">أو اسحب الملف وأفلته هنا</p>
                      </div>
                    </button>
                  </div>
                  
                  {excelFile && (
                    <Button
                      onClick={handleExcelImport}
                      disabled={loading}
                      className="w-full py-6 text-lg"
                    >
                      {loading ? 'جاري الاستيراد...' : 'استيراد المنتجات'}
                    </Button>
                  )}
                </div>
              </div>
              
              {/* نتيجة الاستيراد */}
              {importResult && (
                <div className={cn(
                  "p-5 rounded-xl",
                  importResult.success ? "bg-green-50 border border-green-200" : "bg-red-50 border border-red-200"
                )}>
                  <h4 className={cn(
                    "font-bold flex items-center gap-2",
                    importResult.success ? "text-green-800" : "text-red-800"
                  )}>
                    {importResult.success ? <CheckCircleIcon className="h-5 w-5" /> : <XMarkIcon className="h-5 w-5" />}
                    {importResult.success ? 'تم الاستيراد بنجاح' : 'حدث خطأ'}
                  </h4>
                  {importResult.success && (
                    <div className="mt-3 text-sm text-green-700 space-y-1">
                      <p>المنتجات المستوردة: <strong>{importResult.imported_count}</strong></p>
                      <p>المنتجات المتخطاة: <strong>{importResult.skipped_count}</strong></p>
                    </div>
                  )}
                  {importResult.errors?.length > 0 && (
                    <ul className="mt-3 text-sm text-red-600 space-y-1">
                      {importResult.errors.slice(0, 5).map((err, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="text-red-400">•</span> {err}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}
          
          {/* الخطوة 2: التصوير الذكي */}
          {step === 2 && method === 'ai_scan' && (
            <div className="space-y-6">
              <div className="bg-green-50 border border-green-200 rounded-xl p-6">
                <div className="flex items-center gap-3 mb-4">
                  <CameraIcon className="h-8 w-8 text-green-600" />
                  <div>
                    <h3 className="font-bold text-green-900">التصوير الذكي بالذكاء الاصطناعي</h3>
                    <p className="text-sm text-green-700">صوّر المنتج واستخرج المواصفات تلقائياً</p>
                  </div>
                </div>
                
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleImageSelect}
                  className="hidden"
                />
                
                {scanPreview ? (
                  <div className="relative">
                    <img
                      src={scanPreview}
                      alt="صورة المنتج"
                      className="w-full max-h-80 object-contain rounded-xl border border-gray-200"
                    />
                    <button
                      onClick={() => {
                        setScanImage(null);
                        setScanPreview(null);
                        setScanResult(null);
                      }}
                      className="absolute top-3 left-3 p-2 bg-red-500 text-white rounded-full hover:bg-red-600 shadow-lg"
                    >
                      <XMarkIcon className="h-5 w-5" />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => imageInputRef.current?.click()}
                    className="w-full flex flex-col items-center justify-center gap-4 p-12 border-2 border-dashed border-green-300 rounded-xl hover:bg-green-100 transition-all"
                  >
                    <PhotoIcon className="h-20 w-20 text-green-400" />
                    <div className="text-center">
                      <p className="text-green-800 font-semibold text-lg">التقط صورة أو اختر من المعرض</p>
                      <p className="text-green-600 text-sm mt-1">سيتم تحليل الصورة واستخراج المواصفات</p>
                    </div>
                  </button>
                )}
                
                {scanImage && !scanResult && (
                  <Button
                    onClick={handleAIScan}
                    disabled={loading}
                    className="w-full mt-4 py-6 text-lg bg-green-600 hover:bg-green-700"
                  >
                    {loading ? (
                      <div className="flex items-center gap-3">
                        <div className="animate-spin h-5 w-5 border-2 border-white border-t-transparent rounded-full"></div>
                        <span>جاري التحليل...</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-3">
                        <SparklesIcon className="h-6 w-6" />
                        <span>تحليل بالذكاء الاصطناعي</span>
                      </div>
                    )}
                  </Button>
                )}
              </div>
            </div>
          )}
          
          {/* الخطوة 3: بيانات المنتج */}
          {step === 3 && method !== 'excel' && (
            <div className="space-y-6">
              {/* البيانات الأساسية */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="md:col-span-2">
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    اسم المنتج بالعربي <span className="text-red-500">*</span>
                  </label>
                  <Input
                    type="text"
                    value={productData.name}
                    onChange={(e) => setProductData(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="مثال: حديد تسليح 12 ملم"
                    className="py-3"
                    required
                  />
                </div>
                
                <div className="md:col-span-2">
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    اسم المنتج بالإنجليزي
                  </label>
                  <Input
                    type="text"
                    value={productData.name_en}
                    onChange={(e) => setProductData(prev => ({ ...prev, name_en: e.target.value }))}
                    placeholder="Example: Steel Rebar 12mm"
                    className="py-3"
                    dir="ltr"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    السعر (ر.س) <span className="text-red-500">*</span>
                  </label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={productData.price}
                    onChange={(e) => setProductData(prev => ({ ...prev, price: e.target.value }))}
                    placeholder="0.00"
                    className="py-3"
                    required
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    الكمية المتوفرة
                  </label>
                  <Input
                    type="number"
                    min="0"
                    value={productData.stock_quantity}
                    onChange={(e) => setProductData(prev => ({ ...prev, stock_quantity: e.target.value }))}
                    placeholder="0"
                    className="py-3"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    وحدة القياس
                  </label>
                  <select
                    value={productData.unit}
                    onChange={(e) => setProductData(prev => ({ ...prev, unit: e.target.value }))}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    {UNITS.map(unit => (
                      <option key={unit.value} value={unit.value}>{unit.label}</option>
                    ))}
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    الحد الأدنى للطلب
                  </label>
                  <Input
                    type="number"
                    min="1"
                    value={productData.min_quantity}
                    onChange={(e) => setProductData(prev => ({ ...prev, min_quantity: e.target.value }))}
                    placeholder="1"
                    className="py-3"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    رمز المنتج (SKU)
                  </label>
                  <Input
                    type="text"
                    value={productData.sku}
                    onChange={(e) => setProductData(prev => ({ ...prev, sku: e.target.value }))}
                    placeholder="مثال: STEEL-12MM-001"
                    className="py-3"
                    dir="ltr"
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">الوصف</label>
                <textarea
                  value={productData.description}
                  onChange={(e) => setProductData(prev => ({ ...prev, description: e.target.value }))}
                  rows={4}
                  placeholder="وصف تفصيلي للمنتج..."
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                />
              </div>
              
              {/* عرض سمات القوالب */}
              {method === 'template' && categoryAttributes.length > 0 && (
                <div className="border-t pt-6">
                  <h4 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
                    <DocumentDuplicateIcon className="h-5 w-5 text-purple-600" />
                    المواصفات الإضافية
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {categoryAttributes.map((attr) => (
                      <div key={attr.id}>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          {attr.name} {attr.is_required && <span className="text-red-500">*</span>}
                        </label>
                        {attr.type === 'select' && attr.templates?.length > 0 ? (
                          <div className="flex flex-wrap gap-2">
                            {attr.templates.map((t) => (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => setProductData(prev => ({
                                  ...prev,
                                  attributes: { ...prev.attributes, [attr.id]: t.value }
                                }))}
                                className={cn(
                                  "px-4 py-2 rounded-lg border-2 transition-all",
                                  productData.attributes[attr.id] === t.value
                                    ? "border-purple-500 bg-purple-50 text-purple-700"
                                    : "border-gray-200 hover:border-purple-300"
                                )}
                              >
                                {t.value}
                              </button>
                            ))}
                          </div>
                        ) : (
                          <Input
                            type={attr.type === 'number' ? 'number' : 'text'}
                            value={productData.attributes[attr.id] || ''}
                            onChange={(e) => setProductData(prev => ({
                              ...prev,
                              attributes: { ...prev.attributes, [attr.id]: e.target.value }
                            }))}
                            className="py-3"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              
              {/* نتيجة المسح الذكي */}
              {scanResult && (
                <div className="bg-green-50 border border-green-200 rounded-xl p-5">
                  <h4 className="font-bold text-green-800 mb-3 flex items-center gap-2">
                    <SparklesIcon className="h-5 w-5" />
                    البيانات المستخرجة بالذكاء الاصطناعي
                  </h4>
                  <div className="space-y-2 text-sm">
                    {scanResult.name && <p><span className="font-medium text-green-700">الاسم:</span> {scanResult.name}</p>}
                    {scanResult.category && <p><span className="font-medium text-green-700">الفئة:</span> {scanResult.category}</p>}
                    {scanResult.specifications && Object.keys(scanResult.specifications).length > 0 && (
                      <div>
                        <span className="font-medium text-green-700">المواصفات:</span>
                        <ul className="mt-1 mr-4 list-disc list-inside text-green-600">
                          {Object.entries(scanResult.specifications).map(([key, val]) => (
                            <li key={key}>{key}: {val}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
        
        {/* Footer */}
        <div className="border-t pt-4 flex justify-between items-center shrink-0">
          <div>
            {step > 1 && (
              <Button
                variant="outline"
                onClick={() => setStep(step - 1)}
                className="gap-2"
              >
                <ArrowRightIcon className="h-5 w-5" />
                السابق
              </Button>
            )}
          </div>
          
          <div className="flex gap-3">
            <Button variant="outline" onClick={onCancel}>
              إلغاء
            </Button>
            
            {step === 3 && method !== 'excel' && (
              <Button
                onClick={handleSubmit}
                disabled={loading || !productData.name || !productData.price}
                className="gap-2 min-w-[140px]"
              >
                {loading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                    جاري الحفظ...
                  </>
                ) : (
                  <>
                    <CheckCircleIcon className="h-5 w-5" />
                    حفظ المنتج
                  </>
                )}
              </Button>
            )}
            
            {method === 'excel' && importResult?.success && (
              <Button
                onClick={() => onComplete?.(importResult)}
                className="gap-2 bg-green-600 hover:bg-green-700"
              >
                <CheckCircleIcon className="h-5 w-5" />
                تم
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ProductWizard;
