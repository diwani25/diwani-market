/**
 * SubmitProposalModal - Modal تقديم عرض سعر
 * ==========================================
 * 
 * المورد يقدم عرض سعر للمناقصة مع expiry_hours و reserve_inventory
 */

import React, { useState } from 'react';
import { useToast } from '../ui/toast';
import axios from '../../config/axios/interceptors';
import {
  XMarkIcon,
  CurrencyDollarIcon,
  ClockIcon,
  DocumentTextIcon,
  PaperClipIcon
} from '@heroicons/react/24/outline';

const SubmitProposalModal = ({ tender, isOpen, onClose, onSuccess }) => {
  const { toast } = useToast();
  
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    price: '',
    currency: 'SAR',
    notes: '',
    expiry_hours: 72, // افتراضي 3 أيام
    reserve_inventory: false,
    attachments: []
  });

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleFileUpload = (e) => {
    const files = Array.from(e.target.files);
    // TODO: رفع الملفات إلى السيرفر
    setFormData(prev => ({
      ...prev,
      attachments: [...prev.attachments, ...files.map(f => f.name)]
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.price || parseFloat(formData.price) <= 0) {
      toast.error('سعر مطلوب', 'يرجى إدخال سعر صحيح');
      return;
    }

    setLoading(true);
    
    try {
      const payload = {
        price: parseFloat(formData.price),
        currency: formData.currency,
        notes: formData.notes || null,
        attachments: formData.attachments
      };
      
      const response = await axios.post(`/tenders/tenders/${tender.id}/bid`, payload);
      
      toast.success('تم تقديم العرض', 'تم تقديم عرضك بنجاح');
      onSuccess && onSuccess(response.data);
      onClose();
      
      // Reset form
      setFormData({
        price: '',
        currency: 'SAR',
        notes: '',
        expiry_hours: 72,
        reserve_inventory: false,
        attachments: []
      });
      
    } catch (error) {
      console.error('Error submitting proposal:', error);
      const errorMessage = error.response?.data?.error || 'حدث خطأ أثناء تقديم العرض';
      toast.error('خطأ', errorMessage);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex justify-between items-center p-6 border-b">
          <h2 className="text-xl font-bold text-gray-900">تقديم عرض سعر</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <XMarkIcon className="h-6 w-6" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Tender Info */}
          <div className="p-4 bg-gray-50 rounded-lg">
            <h3 className="font-semibold text-gray-900 mb-2">{tender.title}</h3>
            <p className="text-sm text-gray-600">{tender.location_address}, {tender.city}</p>
          </div>

          {/* Price */}
          <div>
            <label htmlFor="price" className="block text-sm font-medium text-gray-700 mb-2">
              السعر المقترح (ريال) *
            </label>
            <div className="relative">
              <CurrencyDollarIcon className="absolute right-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="number"
                id="price"
                name="price"
                value={formData.price}
                onChange={handleInputChange}
                className="input-field pr-10"
                placeholder="10000"
                step="0.01"
                min="0"
                required
                style={{ direction: 'ltr' }}
              />
            </div>
          </div>

          {/* Notes */}
          <div>
            <label htmlFor="notes" className="block text-sm font-medium text-gray-700 mb-2">
              ملاحظات (اختياري)
            </label>
            <textarea
              id="notes"
              name="notes"
              rows={4}
              value={formData.notes}
              onChange={handleInputChange}
              className="input-field"
              placeholder="مثال: شامل الضريبة والتوصيل، جاهز للتوريد خلال أسبوع..."
            />
            <p className="text-xs text-gray-500 mt-1">
              💡 نصيحة: اذكر إذا كان السعر شامل الضريبة أو التوصيل
            </p>
          </div>

          {/* Expiry Hours */}
          <div>
            <label htmlFor="expiry_hours" className="block text-sm font-medium text-gray-700 mb-2 flex items-center">
              <ClockIcon className="h-4 w-4 ml-1" />
              صلاحية العرض (ساعات) *
            </label>
            <select
              id="expiry_hours"
              name="expiry_hours"
              value={formData.expiry_hours}
              onChange={handleInputChange}
              className="input-field"
              required
            >
              <option value={24}>24 ساعة (يوم واحد)</option>
              <option value={48}>48 ساعة (يومان)</option>
              <option value={72}>72 ساعة (3 أيام) - موصى به</option>
              <option value={168}>168 ساعة (أسبوع)</option>
            </select>
            <p className="text-xs text-gray-500 mt-1">
              بعد انتهاء الصلاحية، سيعود العرض تلقائياً إلى PENDING
            </p>
          </div>

          {/* Reserve Inventory */}
          <div className="flex items-center p-4 border border-gray-200 rounded-lg">
            <input
              type="checkbox"
              id="reserve_inventory"
              name="reserve_inventory"
              checked={formData.reserve_inventory}
              onChange={handleInputChange}
              className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
            />
            <label htmlFor="reserve_inventory" className="mr-3 text-sm text-gray-700">
              حجز المخزون لهذا العرض
            </label>
            <p className="text-xs text-gray-500 mr-auto">
              (إذا انتهت الصلاحية، يعود المخزون تلقائياً)
            </p>
          </div>

          {/* Attachments */}
          <div>
            <label htmlFor="attachments" className="block text-sm font-medium text-gray-700 mb-2">
              ملفات عرض السعر (اختياري)
            </label>
            <input
              type="file"
              id="attachments"
              multiple
              onChange={handleFileUpload}
              className="hidden"
              accept=".pdf,.doc,.docx,.xls,.xlsx"
            />
            <label
              htmlFor="attachments"
              className="flex items-center justify-center p-4 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:bg-gray-50"
            >
              <PaperClipIcon className="h-5 w-5 ml-2 text-gray-400" />
              <span className="text-gray-600">اضغط لرفع الملفات (PDF, Excel)</span>
            </label>
          </div>

          {/* Actions */}
          <div className="flex justify-end space-x-4 space-x-reverse pt-4 border-t">
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary"
              disabled={loading}
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={loading}
              className="btn-primary flex items-center"
            >
              {loading ? (
                <>
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white ml-2"></div>
                  جاري الإرسال...
                </>
              ) : (
                <>
                  <DocumentTextIcon className="h-5 w-5 ml-2" />
                  تقديم العرض
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default SubmitProposalModal;


