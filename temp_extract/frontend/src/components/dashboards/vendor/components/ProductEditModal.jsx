/**
 * واجهة تعديل المنتج - منصة ديواني
 * ===================================
 * 
 * واجهة شاملة لتعديل بيانات المنتج:
 * - البيانات الأساسية (اسم، سعر، كمية، وصف)
 * - تغيير الحالة (نشط/غير نشط)
 * - إدارة الصور (إضافة، حذف)
 */

import React, { useState, useRef, useEffect } from 'react';
import { useToast } from '../../../ui/toast';
import axios from '../../../../config/axios/interceptors';
import {
  XMarkIcon,
  PhotoIcon,
  TrashIcon,
  PlusIcon,
  ArrowPathIcon,
  CheckIcon,
  CurrencyDollarIcon,
  CubeIcon,
  DocumentTextIcon,
  TagIcon
} from '@heroicons/react/24/outline';

const ProductEditModal = ({ product, onClose, onSave }) => {
  const { toast } = useToast();
  const imageInputRef = useRef(null);
  
  // حالة النموذج
  const [loading, setLoading] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [formData, setFormData] = useState({
    name: product?.name || '',
    price: product?.price || '',
    stock_quantity: product?.stock_quantity || '',
    description: product?.description || '',
    status: product?.status || 'draft',
    sku: product?.sku || '',
  });
  
  // صور المنتج
  const [images, setImages] = useState([]);
  const [deletedImages, setDeletedImages] = useState([]);
  const [newImages, setNewImages] = useState([]);
  
  // تحميل صور المنتج الحالية
  useEffect(() => {
    if (product?.images) {
      setImages(product.images);
    } else if (product?.id) {
      fetchProductImages();
    }
  }, [product]);
  
  const fetchProductImages = async () => {
    try {
      const response = await axios.get(`/products/vendor/products/${product.id}/images`);
      if (response.data && Array.isArray(response.data)) {
        setImages(response.data);
      }
    } catch (error) {
      console.error('Error fetching images:', error);
    }
  };
  
  // تحديث حقول النموذج
  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };
  
  // اختيار صورة جديدة
  const handleImageSelect = (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;
    
    // التحقق من نوع الملفات
    const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    const maxSize = 5 * 1024 * 1024; // 5MB
    
    const validFiles = files.filter(file => {
      if (!validTypes.includes(file.type)) {
        toast.error('خطأ', `نوع الملف ${file.name} غير مدعوم`);
        return false;
      }
      if (file.size > maxSize) {
        toast.error('خطأ', `حجم الملف ${file.name} كبير جداً (الحد الأقصى 5MB)`);
        return false;
      }
      return true;
    });
    
    // إنشاء معاينة للصور
    validFiles.forEach(file => {
      const reader = new FileReader();
      reader.onload = (e) => {
        setNewImages(prev => [...prev, {
          file,
          preview: e.target.result,
          id: `new-${Date.now()}-${Math.random()}`
        }]);
      };
      reader.readAsDataURL(file);
    });
    
    // مسح input
    if (imageInputRef.current) {
      imageInputRef.current.value = '';
    }
  };
  
  // حذف صورة موجودة
  const handleDeleteExistingImage = (imageId) => {
    setDeletedImages(prev => [...prev, imageId]);
    setImages(prev => prev.filter(img => img.id !== imageId));
  };
  
  // حذف صورة جديدة (لم يتم رفعها بعد)
  const handleDeleteNewImage = (imageId) => {
    setNewImages(prev => prev.filter(img => img.id !== imageId));
  };
  
  // رفع الصور الجديدة
  const uploadNewImages = async (productId) => {
    if (newImages.length === 0) return [];
    
    const uploadedImages = [];
    setUploadingImage(true);
    
    for (const imageData of newImages) {
      try {
        const formData = new FormData();
        formData.append('image', imageData.file);
        
        const response = await axios.post(
          `/products/vendor/products/${productId}/images`,
          formData,
          {
            headers: { 'Content-Type': 'multipart/form-data' }
          }
        );
        
        if (response.data) {
          uploadedImages.push(response.data);
        }
      } catch (error) {
        console.error('Error uploading image:', error);
        toast.error('خطأ', `فشل رفع صورة: ${imageData.file.name}`);
      }
    }
    
    setUploadingImage(false);
    return uploadedImages;
  };
  
  // حذف الصور المحذوفة من الخادم
  const deleteRemovedImages = async (productId) => {
    for (const imageId of deletedImages) {
      try {
        await axios.delete(`/products/vendor/products/${productId}/images/${imageId}`);
      } catch (error) {
        console.error('Error deleting image:', error);
      }
    }
  };
  
  // حفظ التغييرات
  const handleSave = async () => {
    // التحقق من البيانات
    if (!formData.name.trim()) {
      toast.error('خطأ', 'اسم المنتج مطلوب');
      return;
    }
    
    if (!formData.price || parseFloat(formData.price) <= 0) {
      toast.error('خطأ', 'السعر يجب أن يكون أكبر من صفر');
      return;
    }
    
    setLoading(true);
    
    try {
      // 1. تحديث بيانات المنتج
      const updateData = {
        name: formData.name,
        price: parseFloat(formData.price),
        stock_quantity: parseInt(formData.stock_quantity) || 0,
        description: formData.description,
        status: formData.status,
      };
      
      if (formData.sku) {
        updateData.sku = formData.sku;
      }
      
      const response = await axios.put(
        `/products/vendor/products/${product.id}`,
        updateData
      );
      
      // 2. رفع الصور الجديدة
      if (newImages.length > 0) {
        await uploadNewImages(product.id);
      }
      
      // 3. حذف الصور المحذوفة
      if (deletedImages.length > 0) {
        await deleteRemovedImages(product.id);
      }
      
      toast.success('نجح', 'تم تحديث المنتج بنجاح');
      
      if (onSave) {
        onSave(response.data);
      }
      
      onClose();
      
    } catch (error) {
      console.error('Error updating product:', error);
      const errorMessage = error.response?.data?.detail || 
                          error.response?.data?.message || 
                          'فشل تحديث المنتج';
      toast.error('خطأ', errorMessage);
    } finally {
      setLoading(false);
    }
  };
  
  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold">تعديل المنتج</h2>
            <p className="text-blue-100 text-sm mt-1">{product?.name}</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/20 rounded-lg transition-colors"
          >
            <XMarkIcon className="h-6 w-6" />
          </button>
        </div>
        
        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-180px)]">
          {/* صور المنتج */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-3">
              صور المنتج
            </label>
            
            <div className="grid grid-cols-4 gap-3">
              {/* الصور الموجودة */}
              {images.map(image => (
                <div key={image.id} className="relative group aspect-square">
                  <img
                    src={image.image_url || image.url || image.image}
                    alt="صورة المنتج"
                    className="w-full h-full object-cover rounded-lg border-2 border-gray-200"
                  />
                  <button
                    onClick={() => handleDeleteExistingImage(image.id)}
                    className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                </div>
              ))}
              
              {/* الصور الجديدة (معاينة) */}
              {newImages.map(image => (
                <div key={image.id} className="relative group aspect-square">
                  <img
                    src={image.preview}
                    alt="صورة جديدة"
                    className="w-full h-full object-cover rounded-lg border-2 border-blue-300"
                  />
                  <div className="absolute top-1 left-1 px-2 py-0.5 bg-blue-500 text-white text-xs rounded">
                    جديدة
                  </div>
                  <button
                    onClick={() => handleDeleteNewImage(image.id)}
                    className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                </div>
              ))}
              
              {/* زر إضافة صورة */}
              {(images.length + newImages.length) < 8 && (
                <button
                  onClick={() => imageInputRef.current?.click()}
                  className="aspect-square border-2 border-dashed border-gray-300 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition-colors flex flex-col items-center justify-center text-gray-400 hover:text-blue-500"
                >
                  <PlusIcon className="h-6 w-6 mb-1" />
                  <span className="text-xs">إضافة صورة</span>
                </button>
              )}
            </div>
            
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleImageSelect}
              className="hidden"
            />
          </div>
          
          {/* البيانات الأساسية */}
          <div className="space-y-4">
            {/* اسم المنتج */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <TagIcon className="h-4 w-4 inline ml-1" />
                اسم المنتج *
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => handleInputChange('name', e.target.value)}
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="اسم المنتج"
              />
            </div>
            
            {/* السعر والكمية */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <CurrencyDollarIcon className="h-4 w-4 inline ml-1" />
                  السعر (ر.س) *
                </label>
                <input
                  type="number"
                  value={formData.price}
                  onChange={(e) => handleInputChange('price', e.target.value)}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="0.00"
                  min="0"
                  step="0.01"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <CubeIcon className="h-4 w-4 inline ml-1" />
                  الكمية المتوفرة
                </label>
                <input
                  type="number"
                  value={formData.stock_quantity}
                  onChange={(e) => handleInputChange('stock_quantity', e.target.value)}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="0"
                  min="0"
                />
              </div>
            </div>
            
            {/* SKU */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                رمز المنتج (SKU)
              </label>
              <input
                type="text"
                value={formData.sku}
                onChange={(e) => handleInputChange('sku', e.target.value)}
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="اختياري"
              />
            </div>
            
            {/* الوصف */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <DocumentTextIcon className="h-4 w-4 inline ml-1" />
                الوصف
              </label>
              <textarea
                value={formData.description}
                onChange={(e) => handleInputChange('description', e.target.value)}
                rows={3}
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none"
                placeholder="وصف المنتج..."
              />
            </div>
            
            {/* حالة المنتج */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                حالة المنتج
              </label>
              <div className="flex gap-3">
                <button
                  onClick={() => handleInputChange('status', 'active')}
                  className={`flex-1 px-4 py-2.5 rounded-lg border-2 transition-colors flex items-center justify-center gap-2 ${
                    formData.status === 'active'
                      ? 'border-green-500 bg-green-50 text-green-700'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <CheckIcon className="h-5 w-5" />
                  نشط
                </button>
                <button
                  onClick={() => handleInputChange('status', 'draft')}
                  className={`flex-1 px-4 py-2.5 rounded-lg border-2 transition-colors flex items-center justify-center gap-2 ${
                    formData.status === 'draft'
                      ? 'border-orange-500 bg-orange-50 text-orange-700'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <ArrowPathIcon className="h-5 w-5" />
                  مسودة
                </button>
              </div>
            </div>
          </div>
        </div>
        
        {/* Footer */}
        <div className="bg-gray-50 px-6 py-4 flex items-center justify-between border-t">
          <button
            onClick={onClose}
            className="px-4 py-2 text-gray-600 hover:text-gray-800 transition-colors"
          >
            إلغاء
          </button>
          
          <button
            onClick={handleSave}
            disabled={loading || uploadingImage}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-blue-300 transition-colors flex items-center gap-2"
          >
            {(loading || uploadingImage) ? (
              <>
                <ArrowPathIcon className="h-5 w-5 animate-spin" />
                {uploadingImage ? 'جاري رفع الصور...' : 'جاري الحفظ...'}
              </>
            ) : (
              <>
                <CheckIcon className="h-5 w-5" />
                حفظ التغييرات
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ProductEditModal;

