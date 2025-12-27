/**
 * معالج إضافة المنتجات الذكي - منصة ديواني
 * ===========================================
 * 
 * واجهة ذكية وديناميكية لإضافة المنتجات:
 * 1. اختيار من الكتالوج الموحد (Master Catalog)
 * 2. استخدام القوالب الديناميكية (Dynamic Templates)
 * 3. رفع صورة واستخراج المواصفات (OCR - قريباً)
 * 4. نسخ منتج موجود (Clone Tool)
 */

import React, { useState, useEffect } from 'react';
import { useToast } from '../../../ui/toast';
import { useTranslation } from 'react-i18next';
import axios from '../../../../config/axios/interceptors';
import {
  MagnifyingGlassIcon,
  PhotoIcon,
  DocumentDuplicateIcon,
  CheckCircleIcon,
  XMarkIcon,
  ArrowRightIcon,
  ArrowLeftIcon,
  SparklesIcon
} from '@heroicons/react/24/outline';

const ProductWizard = ({ onComplete, onCancel }) => {
  const { t } = useTranslation();
  const { toast } = useToast();

  // حالة المعالج
  const [step, setStep] = useState(1); // 1: الطريقة, 2: الكتالوج, 3: القوالب, 4: التفاصيل
  const [method, setMethod] = useState(null); // 'catalog', 'template', 'ocr', 'clone'

  // بيانات المنتج
  const [productData, setProductData] = useState({
    name: '',
    name_en: '',
    price: '',
    stock_quantity: '',
    description: '',
    description_en: '',
    category_id: '',
    attributes: {},
  });

  // بيانات الكتالوج
  const [masterProducts, setMasterProducts] = useState([]);
  const [selectedMasterProduct, setSelectedMasterProduct] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);

  // بيانات القوالب
  const [categories, setCategories] = useState([]);
  const [categoryAttributes, setCategoryAttributes] = useState([]);

  // =============================================
  // الخطوة 1: اختيار الطريقة
  // =============================================

  const methods = [
    {
      id: 'catalog',
      title: t('dashboard.supplier.wizards.methods.catalog'),
      description: t('dashboard.supplier.wizards.methods.catalogDesc'),
      icon: SparklesIcon,
      color: 'blue',
    },
    {
      id: 'template',
      title: t('dashboard.supplier.wizards.methods.template'),
      description: t('dashboard.supplier.wizards.methods.templateDesc'),
      icon: DocumentDuplicateIcon,
      color: 'purple',
    },
    {
      id: 'ocr',
      title: t('dashboard.supplier.wizards.methods.ocr'),
      description: t('dashboard.supplier.wizards.methods.ocrDesc'),
      icon: PhotoIcon,
      color: 'green',
      disabled: true,
    },
    {
      id: 'clone',
      title: t('dashboard.supplier.wizards.methods.clone'),
      description: t('dashboard.supplier.wizards.methods.cloneDesc'),
      icon: DocumentDuplicateIcon,
      color: 'yellow',
    },
  ];

  // =============================================
  // الخطوة 2: البحث في الكتالوج
  // =============================================

  useEffect(() => {
    if (method === 'catalog' && step === 2) {
      searchMasterProducts();
    }
  }, [method, step, searchQuery]);

  const searchMasterProducts = async () => {
    if (!searchQuery.trim()) {
      setMasterProducts([]);
      return;
    }

    setLoading(true);
    try {
      const response = await axios.get('/products/master-products/search', {
        params: {
          query: searchQuery,
          limit: 20,
        },
      });
      setMasterProducts(response.data);
    } catch (error) {
      console.error('Error searching master products:', error);
      toast.error('خطأ', 'حدث خطأ في البحث');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectMasterProduct = async (masterProduct) => {
    setSelectedMasterProduct(masterProduct);

    // جلب تفاصيل المنتج القياسي
    try {
      const response = await axios.get(`/products/master-products/${masterProduct.id}`);
      const details = response.data;

      setProductData(prev => ({
        ...prev,
        name: details.name,
        description: details.description || '',
        category_id: details.category.id,
      }));

      setStep(3); // الانتقال لخطوة التفاصيل
    } catch (error) {
      console.error('Error fetching master product details:', error);
      toast.error('خطأ', 'حدث خطأ في جلب تفاصيل المنتج');
    }
  };

  // =============================================
  // الخطوة 2: القوالب الديناميكية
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

    // جلب السمات الديناميكية للفئة
    try {
      const response = await axios.get(`/products/categories/${categoryId}/attributes`);
      setCategoryAttributes(response.data);
      setStep(3); // الانتقال لخطوة السمات
    } catch (error) {
      console.error('Error fetching category attributes:', error);
      toast.error('خطأ', 'حدث خطأ في جلب السمات');
    }
  };

  const handleAttributeChange = (attributeId, value) => {
    setProductData(prev => ({
      ...prev,
      attributes: {
        ...prev.attributes,
        [attributeId]: value,
      },
    }));
  };

  // =============================================
  // الخطوة 3: التفاصيل النهائية
  // =============================================

  const handleSubmit = async () => {
    if (!productData.name || !productData.price) {
      toast.error('خطأ', 'يرجى إدخال الاسم والسعر');
      return;
    }

    setLoading(true);
    try {
      let response;

      if (method === 'catalog' && selectedMasterProduct) {
        // إنشاء المنتج ثم ربطه بالمنتج القياسي
        const createResponse = await axios.post('/products/vendor/products', {
          name: productData.name,
          name_en: productData.name_en,
          price: parseFloat(productData.price),
          stock_quantity: parseFloat(productData.stock_quantity) || 0,
          description: productData.description,
          description_en: productData.description_en,
          category_id: productData.category_id,
        });

        // ربط المنتج بالمنتج القياسي
        await axios.post(`/products/vendor/products/${createResponse.data.id}/link-master`, {
          master_product_id: selectedMasterProduct.id,
          auto_sync: true,
        });

        response = createResponse;
      } else if (method === 'template') {
        // إنشاء المنتج من السمات
        response = await axios.post('/products/vendor/products/create-from-attributes', {
          category_id: productData.category_id,
          name: productData.name,
          name_en: productData.name_en,
          description: productData.description,
          description_en: productData.description_en,
          price: parseFloat(productData.price),
          attributes: productData.attributes,
          stock_quantity: parseFloat(productData.stock_quantity) || 0,
        });
      }

      toast.success('تم بنجاح', 'تم إنشاء المنتج بنجاح');
      onComplete?.(response.data);
    } catch (error) {
      console.error('Error creating product:', error);
      toast.error('خطأ', error.response?.data?.detail || 'حدث خطأ في إنشاء المنتج');
    } finally {
      setLoading(false);
    }
  };

  // =============================================
  // Render
  // =============================================

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex justify-between items-center">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">{t('dashboard.supplier.wizards.addProduct')}</h2>
            <p className="text-sm text-gray-600 mt-1">{t('dashboard.supplier.wizards.subtitle')}</p>
          </div>
          <button
            onClick={onCancel}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <XMarkIcon className="h-6 w-6 text-gray-500" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          {/* Progress Steps */}
          <div className="flex items-center justify-center mb-8">
            {[1, 2, 3, 4].map((s) => (
              <React.Fragment key={s}>
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold ${s <= step
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-200 text-gray-500'
                    }`}
                >
                  {s < step ? <CheckCircleIcon className="h-6 w-6" /> : s}
                </div>
                {s < 4 && (
                  <div
                    className={`h-1 w-20 ${s < step ? 'bg-blue-600' : 'bg-gray-200'
                      }`}
                  />
                )}
              </React.Fragment>
            ))}
          </div>

          {/* Step 1: Choose Method */}
          {step === 1 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {methods.map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    onClick={() => {
                      if (m.disabled) {
                        toast.info('قريباً', 'هذه الميزة قيد التطوير');
                        return;
                      }
                      setMethod(m.id);
                      setStep(2);
                    }}
                    disabled={m.disabled}
                    className={`p-6 rounded-xl border-2 transition-all text-right ${m.disabled
                        ? 'border-gray-200 bg-gray-50 opacity-50 cursor-not-allowed'
                        : `border-${m.color}-200 hover:border-${m.color}-400 hover:shadow-lg`
                      }`}
                  >
                    <div className="flex items-start gap-4">
                      <div className={`bg-${m.color}-100 p-3 rounded-lg`}>
                        <Icon className={`h-6 w-6 text-${m.color}-600`} />
                      </div>
                      <div className="flex-1">
                        <h3 className="font-semibold text-gray-900 mb-1">{m.title}</h3>
                        <p className="text-sm text-gray-600">{m.description}</p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Step 2: Master Catalog Search */}
          {step === 2 && method === 'catalog' && (
            <div>
              <div className="relative mb-6">
                <MagnifyingGlassIcon className="absolute right-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('dashboard.supplier.wizards.search.placeholder')}
                  className="w-full pr-10 pl-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  autoFocus
                />
              </div>

              {loading ? (
                <div className="text-center py-12">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
                  <p className="mt-4 text-gray-600">{t('dashboard.supplier.wizards.search.loading')}</p>
                </div>
              ) : masterProducts.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-96 overflow-y-auto">
                  {masterProducts.map((product) => (
                    <button
                      key={product.id}
                      onClick={() => handleSelectMasterProduct(product)}
                      className="p-4 border border-gray-200 rounded-lg hover:border-blue-400 hover:shadow-md transition-all text-right"
                    >
                      <div className="flex items-start gap-4">
                        {product.image && (
                          <img
                            src={product.image}
                            alt={product.name}
                            className="w-16 h-16 object-cover rounded-lg"
                          />
                        )}
                        <div className="flex-1">
                          <h3 className="font-semibold text-gray-900 mb-1">{product.name}</h3>
                          {product.brand && (
                            <p className="text-sm text-gray-600 mb-1">الماركة: {product.brand}</p>
                          )}
                          <p className="text-xs text-gray-500">
                            {product.specifications_count} مواصفة
                          </p>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              ) : searchQuery ? (
                <div className="text-center py-12">
                  <p className="text-gray-600">لم يتم العثور على منتجات</p>
                  <p className="text-sm text-gray-500 mt-2">جرب كلمات بحث أخرى</p>
                </div>
              ) : (
                <div className="text-center py-12">
                  <SparklesIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-600">ابدأ بالبحث عن منتج</p>
                  <p className="text-sm text-gray-500 mt-2">اكتب اسم المنتج في مربع البحث أعلاه</p>
                </div>
              )}
            </div>
          )}

          {/* Step 2: Template - Category Selection */}
          {step === 2 && method === 'template' && (
            <div>
              <h3 className="text-lg font-semibold text-gray-900 mb-4">اختر الفئة</h3>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {categories.map((category) => (
                  <button
                    key={category.id}
                    onClick={() => handleCategorySelect(category.id)}
                    className="p-4 border border-gray-200 rounded-lg hover:border-purple-400 hover:shadow-md transition-all text-center"
                  >
                    <h4 className="font-medium text-gray-900">{category.name}</h4>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Step 3: Attributes (Template Method) */}
          {step === 3 && method === 'template' && categoryAttributes.length > 0 && (
            <div>
              <h3 className="text-lg font-semibold text-gray-900 mb-6">{t('dashboard.supplier.wizards.fields.attributes')}</h3>
              <div className="space-y-6">
                {categoryAttributes.map((attr) => (
                  <div key={attr.id}>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      {attr.name}
                      {attr.is_required && <span className="text-red-500 mr-1">*</span>}
                    </label>

                    {attr.type === 'select' && attr.templates.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {attr.templates.map((template) => (
                          <button
                            key={template.id}
                            onClick={() => handleAttributeChange(attr.id, template.value)}
                            className={`px-4 py-2 rounded-lg border-2 transition-all ${productData.attributes[attr.id] === template.value
                                ? 'border-purple-500 bg-purple-50 text-purple-700'
                                : 'border-gray-200 hover:border-purple-300'
                              }`}
                          >
                            {template.value}
                          </button>
                        ))}
                      </div>
                    ) : attr.type === 'number' ? (
                      <input
                        type="number"
                        value={productData.attributes[attr.id] || ''}
                        onChange={(e) => handleAttributeChange(attr.id, e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500"
                        required={attr.is_required}
                      />
                    ) : (
                      <input
                        type="text"
                        value={productData.attributes[attr.id] || ''}
                        onChange={(e) => handleAttributeChange(attr.id, e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500"
                        required={attr.is_required}
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Step 3: Final Details */}
          {step === 3 && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    {t('dashboard.supplier.wizards.fields.nameAr')} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={productData.name}
                    onChange={(e) => setProductData(prev => ({ ...prev, name: e.target.value }))}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    dir="rtl"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    {t('dashboard.supplier.wizards.fields.nameEn')}
                  </label>
                  <input
                    type="text"
                    value={productData.name_en}
                    onChange={(e) => setProductData(prev => ({ ...prev, name_en: e.target.value }))}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    dir="ltr"
                    placeholder="Product Name (English)"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    {t('dashboard.supplier.wizards.fields.price')} ({t('products.sar')}) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={productData.price}
                    onChange={(e) => setProductData(prev => ({ ...prev, price: e.target.value }))}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    {t('dashboard.supplier.wizards.fields.stock')}
                  </label>
                  <input
                    type="number"
                    value={productData.stock_quantity}
                    onChange={(e) => setProductData(prev => ({ ...prev, stock_quantity: e.target.value }))}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    {t('dashboard.supplier.wizards.fields.descriptionAr')}
                  </label>
                  <textarea
                    value={productData.description}
                    onChange={(e) => setProductData(prev => ({ ...prev, description: e.target.value }))}
                    rows={4}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    dir="rtl"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    {t('dashboard.supplier.wizards.fields.descriptionEn')}
                  </label>
                  <textarea
                    value={productData.description_en}
                    onChange={(e) => setProductData(prev => ({ ...prev, description_en: e.target.value }))}
                    rows={4}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    dir="ltr"
                    placeholder="Product Description (English)"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 bg-white border-t border-gray-200 px-6 py-4 flex justify-between">
          <div className="flex gap-3">
            {step > 1 && (
              <button
                onClick={() => setStep(step - 1)}
                className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 flex items-center gap-2"
              >
                <ArrowRightIcon className="h-5 w-5" />
                {t('dashboard.supplier.wizards.buttons.back')}
              </button>
            )}
          </div>

          <div className="flex gap-3">
            <button
              onClick={onCancel}
              className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              {t('dashboard.supplier.wizards.buttons.cancel')}
            </button>
            {step === 3 && (
              <button
                onClick={handleSubmit}
                disabled={loading}
                className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
              >
                {loading ? (
                  <>
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                    {t('dashboard.supplier.wizards.buttons.saving')}
                  </>
                ) : (
                  <>
                    {t('dashboard.supplier.wizards.buttons.save')}
                    <ArrowLeftIcon className="h-5 w-5" />
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductWizard;



