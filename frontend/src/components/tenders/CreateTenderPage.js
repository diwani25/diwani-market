/**
 * CreateTenderPage - شاشة إنشاء مناقصة جديدة
 * ============================================
 * 
 * العميل ينشر طلباً معقداً (مثل: "مطلوب خرسانة وحديد لفيلا 400م")
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../App';
import { useToast } from '../ui/toast';
import axios from '../../config/axios/interceptors';
import {
  DocumentTextIcon,
  MapPinIcon,
  CalendarIcon,
  CurrencyDollarIcon,
  PaperClipIcon,
  XMarkIcon
} from '@heroicons/react/24/outline';

const CreateTenderPage = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [categories, setCategories] = useState([]);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    latitude: null,
    longitude: null,
    location_address: '',
    city: '',
    district: '',
    category_ids: [],
    budget_min: '',
    budget_max: '',
    deadline: '',
    expected_start_date: '',
    expected_end_date: '',
    attachments: []
  });

  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    try {
      const response = await axios.get('/products/categories');
      setCategories(response.data || []);
    } catch (error) {
      console.error('Error fetching categories:', error);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleCategoryToggle = (categoryId) => {
    setFormData(prev => ({
      ...prev,
      category_ids: prev.category_ids.includes(categoryId)
        ? prev.category_ids.filter(id => id !== categoryId)
        : [...prev.category_ids, categoryId]
    }));
  };

  const handleLocationSelect = (lat, lng, address) => {
    setFormData(prev => ({
      ...prev,
      latitude: lat,
      longitude: lng,
      location_address: address
    }));
  };

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;
    const formDataFiles = new FormData();
    files.forEach(f => formDataFiles.append('files', f));
    try {
      const uploadResp = await axios.post('/tenders/upload', formDataFiles, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      const urls = uploadResp.data.urls || [];
      setFormData(prev => ({
        ...prev,
        attachments: [...prev.attachments, ...urls]
      }));
    } catch (err) {
      console.error('Upload error:', err);
      toast.error(t('toast.error'), t('common.errorUploading'));
    }
  };

  const removeAttachment = (index) => {
    setFormData(prev => ({
      ...prev,
      attachments: prev.attachments.filter((_, i) => i !== index)
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // التحقق من البيانات المطلوبة
    if (!formData.title.trim()) {
      toast.error(t('tenders.createTender.titleRequired'), t('tenders.createTender.enterTitle'));
      return;
    }

    if (!formData.description.trim()) {
      toast.error(t('tenders.createTender.descRequired'), t('tenders.createTender.enterDesc'));
      return;
    }

    if (!formData.latitude || !formData.longitude) {
      toast.error(t('tenders.createTender.locationRequired'), t('tenders.createTender.selectLocation'));
      return;
    }

    if (formData.category_ids.length === 0) {
      toast.error(t('tenders.createTender.categoryRequired'), t('tenders.createTender.selectCategory'));
      return;
    }

    if (!formData.deadline) {
      toast.error(t('tenders.createTender.deadlineRequired'), t('tenders.createTender.selectDeadline'));
      return;
    }

    if (!formData.city) {
      toast.error(t('tenders.createTender.cityRequired'), t('tenders.createTender.enterCity'));
      return;
    }

    setLoading(true);

    try {
      const payload = {
        title: formData.title,
        description: formData.description,
        latitude: formData.latitude,
        longitude: formData.longitude,
        location_address: formData.location_address,
        city: formData.city,
        district: formData.district || null,
        category_ids: formData.category_ids,
        budget_min: formData.budget_min ? parseFloat(formData.budget_min) : null,
        budget_max: formData.budget_max ? parseFloat(formData.budget_max) : null,
        deadline: formData.deadline,
        expected_start_date: formData.expected_start_date || null,
        expected_end_date: formData.expected_end_date || null,
        attachments: formData.attachments
      };

      const response = await axios.post('/tenders/tenders', payload);

      toast.success(t('tenders.createTender.created'), t('tenders.createTender.createdSuccess'));
      navigate(`/tenders/${response.data.id}`);

    } catch (error) {
      console.error('Error creating tender:', error);
      const errorMessage = error.response?.data?.error || t('tenders.createTender.createError');
      toast.error(t('toast.error'), errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">{t('tenders.createTender.title')}</h1>
          <p className="text-gray-600 mt-2">{t('tenders.createTender.subtitle')}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* العنوان والوصف */}
          <div className="card">
            <div className="card-header">
              <h2 className="text-lg font-semibold text-gray-900 flex items-center">
                <DocumentTextIcon className="h-5 w-5 ml-2" />
                {t('tenders.createTender.tenderInfo')}
              </h2>
            </div>
            <div className="card-body space-y-4">
              <div>
                <label htmlFor="title" className="block text-sm font-medium text-gray-700 mb-2">
                  {t('tenders.createTender.tenderTitle')} *
                </label>
                <input
                  type="text"
                  id="title"
                  name="title"
                  value={formData.title}
                  onChange={handleInputChange}
                  className="input-field"
                  placeholder={t('tenders.createTender.tenderTitlePlaceholder')}
                  required
                />
              </div>

              <div>
                <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-2">
                  {t('tenders.createTender.description')} *
                </label>
                <textarea
                  id="description"
                  name="description"
                  rows={6}
                  value={formData.description}
                  onChange={handleInputChange}
                  className="input-field"
                  placeholder={t('tenders.createTender.descriptionPlaceholder')}
                  required
                />
              </div>
            </div>
          </div>

          {/* الموقع الجغرافي */}
          <div className="card">
            <div className="card-header">
              <h2 className="text-lg font-semibold text-gray-900 flex items-center">
                <MapPinIcon className="h-5 w-5 ml-2" />
                {t('tenders.createTender.projectLocation')}
              </h2>
            </div>
            <div className="card-body space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="city" className="block text-sm font-medium text-gray-700 mb-2">
                    {t('tenders.createTender.city')} *
                  </label>
                  <input
                    type="text"
                    id="city"
                    name="city"
                    value={formData.city}
                    onChange={handleInputChange}
                    className="input-field"
                    placeholder={t('tenders.createTender.cityPlaceholder')}
                    required
                  />
                </div>

                <div>
                  <label htmlFor="district" className="block text-sm font-medium text-gray-700 mb-2">
                    {t('tenders.createTender.district')}
                  </label>
                  <input
                    type="text"
                    id="district"
                    name="district"
                    value={formData.district}
                    onChange={handleInputChange}
                    className="input-field"
                    placeholder={t('tenders.createTender.districtPlaceholder')}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="location_address" className="block text-sm font-medium text-gray-700 mb-2">
                  {t('tenders.createTender.projectAddress')} *
                </label>
                <textarea
                  id="location_address"
                  name="location_address"
                  rows={2}
                  value={formData.location_address}
                  onChange={handleInputChange}
                  className="input-field"
                  placeholder={t('tenders.createTender.addressPlaceholder')}
                  required
                />
              </div>

              {/* TODO: إضافة خريطة لاختيار الموقع */}
              <div className="p-4 bg-gray-100 rounded-lg text-center text-gray-500">
                🗺️ {t('tenders.createTender.mapComingSoon')}
              </div>
            </div>
          </div>

          {/* التصنيفات */}
          <div className="card">
            <div className="card-header">
              <h2 className="text-lg font-semibold text-gray-900">{t('tenders.createTender.categoriesRequired')} *</h2>
            </div>
            <div className="card-body">
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {categories.map((category) => (
                  <label
                    key={category.id}
                    className={`flex items-center p-3 border rounded-lg cursor-pointer transition ${formData.category_ids.includes(category.id)
                      ? 'border-blue-500 bg-blue-50'
                      : 'border-gray-200 hover:bg-gray-50'
                      }`}
                  >
                    <input
                      type="checkbox"
                      checked={formData.category_ids.includes(category.id)}
                      onChange={() => handleCategoryToggle(category.id)}
                      className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                    />
                    <span className="mr-2 text-sm font-medium text-gray-900">
                      {category.name}
                    </span>
                  </label>
                ))}
              </div>
              {categories.length === 0 && (
                <p className="text-gray-500 text-center py-4">{t('tenders.createTender.loadingCategories')}</p>
              )}
            </div>
          </div>

          {/* الميزانية */}
          <div className="card">
            <div className="card-header">
              <h2 className="text-lg font-semibold text-gray-900 flex items-center">
                <CurrencyDollarIcon className="h-5 w-5 ml-2" />
                {t('tenders.createTender.budgetOptional')}
              </h2>
            </div>
            <div className="card-body">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="budget_min" className="block text-sm font-medium text-gray-700 mb-2">
                    {t('tenders.createTender.budgetMin')}
                  </label>
                  <input
                    type="number"
                    id="budget_min"
                    name="budget_min"
                    value={formData.budget_min}
                    onChange={handleInputChange}
                    className="input-field"
                    placeholder="50000"
                    min="0"
                  />
                </div>

                <div>
                  <label htmlFor="budget_max" className="block text-sm font-medium text-gray-700 mb-2">
                    {t('tenders.createTender.budgetMax')}
                  </label>
                  <input
                    type="number"
                    id="budget_max"
                    name="budget_max"
                    value={formData.budget_max}
                    onChange={handleInputChange}
                    className="input-field"
                    placeholder="100000"
                    min="0"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* المواعيد */}
          <div className="card">
            <div className="card-header">
              <h2 className="text-lg font-semibold text-gray-900 flex items-center">
                <CalendarIcon className="h-5 w-5 ml-2" />
                {t('tenders.createTender.dates')}
              </h2>
            </div>
            <div className="card-body space-y-4">
              <div>
                <label htmlFor="deadline" className="block text-sm font-medium text-gray-700 mb-2">
                  {t('tenders.createTender.closeDate')} *
                </label>
                <input
                  type="datetime-local"
                  id="deadline"
                  name="deadline"
                  value={formData.deadline}
                  onChange={handleInputChange}
                  className="input-field"
                  required
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="expected_start_date" className="block text-sm font-medium text-gray-700 mb-2">
                    {t('tenders.createTender.expectedStart')}
                  </label>
                  <input
                    type="date"
                    id="expected_start_date"
                    name="expected_start_date"
                    value={formData.expected_start_date}
                    onChange={handleInputChange}
                    className="input-field"
                  />
                </div>

                <div>
                  <label htmlFor="expected_end_date" className="block text-sm font-medium text-gray-700 mb-2">
                    {t('tenders.createTender.expectedEnd')}
                  </label>
                  <input
                    type="date"
                    id="expected_end_date"
                    name="expected_end_date"
                    value={formData.expected_end_date}
                    onChange={handleInputChange}
                    className="input-field"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* الملفات المرفقة */}
          <div className="card">
            <div className="card-header">
              <h2 className="text-lg font-semibold text-gray-900 flex items-center">
                <PaperClipIcon className="h-5 w-5 ml-2" />
                {t('tenders.createTender.attachmentsOptional')}
              </h2>
            </div>
            <div className="card-body">
              <input
                type="file"
                id="attachments"
                multiple
                onChange={handleFileUpload}
                className="hidden"
                accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png"
              />
              <label
                htmlFor="attachments"
                className="flex items-center justify-center p-4 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:bg-gray-50"
              >
                <PaperClipIcon className="h-5 w-5 ml-2 text-gray-400" />
                <span className="text-gray-600">{t('tenders.createTender.uploadFiles')}</span>
              </label>

              {formData.attachments.length > 0 && (
                <div className="mt-4 space-y-2">
                  {formData.attachments.map((file, index) => (
                    <div key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                      <span className="text-sm text-gray-700">{file}</span>
                      <button
                        type="button"
                        onClick={() => removeAttachment(index)}
                        className="text-red-500 hover:text-red-700"
                      >
                        <XMarkIcon className="h-5 w-5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex justify-end space-x-4 space-x-reverse">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="btn-secondary"
            >
              {t('tenders.createTender.cancel')}
            </button>
            <button
              type="submit"
              disabled={loading}
              className="btn-primary flex items-center"
            >
              {loading ? (
                <>
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white ml-2"></div>
                  {t('tenders.createTender.creating')}
                </>
              ) : (
                t('tenders.createTender.create')
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateTenderPage;


