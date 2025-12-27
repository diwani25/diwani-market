/**
 * MyTendersPage - قائمة مناقصاتي
 * ===============================
 * 
 * يعرض جميع المناقصات التي أنشأها العميل
 */

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../App';
import { useToast } from '../ui/toast';
import axios from '../../config/axios/interceptors';
import {
  DocumentTextIcon,
  EyeIcon,
  ChatBubbleLeftRightIcon,
  CalendarIcon,
  CurrencyDollarIcon,
  CheckCircleIcon,
  ClockIcon,
  XCircleIcon,
  MapPinIcon
} from '@heroicons/react/24/outline';

const MyTendersPage = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { toast } = useToast();

  const [tenders, setTenders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTenders();
  }, []);

  const fetchTenders = async () => {
    try {
      const response = await axios.get('/tenders/tenders/my');
      setTenders(response.data?.items || response.data || []);
    } catch (error) {
      console.error('Error fetching tenders:', error);
      toast.error(t('toast.error'), t('tenders.myTenders.errorLoading'));
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status) => {
    const badges = {
      draft: { color: 'bg-gray-100 text-gray-800', label: t('tenders.status.draft'), icon: DocumentTextIcon },
      open: { color: 'bg-green-100 text-green-800', label: t('tenders.status.open'), icon: CheckCircleIcon },
      closed: { color: 'bg-gray-100 text-gray-800', label: t('tenders.status.closed'), icon: XCircleIcon },
      awarded: { color: 'bg-blue-100 text-blue-800', label: t('tenders.status.awarded'), icon: CheckCircleIcon },
      cancelled: { color: 'bg-red-100 text-red-800', label: t('tenders.status.cancelled'), icon: XCircleIcon }
    };

    const badge = badges[status] || badges.draft;
    const Icon = badge.icon;

    return (
      <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${badge.color}`}>
        <Icon className="h-4 w-4 ml-1" />
        {badge.label}
      </span>
    );
  };

  const formatDate = (dateString) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('ar-SA', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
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
        <div className="mb-8 flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">{t('tenders.myTenders.title')}</h1>
            <p className="text-gray-600 mt-2">{t('tenders.myTenders.subtitle')}</p>
          </div>
          <Link
            to="/tenders/create"
            className="btn-primary flex items-center"
          >
            <DocumentTextIcon className="h-5 w-5 ml-2" />
            {t('tenders.myTenders.createNew')}
          </Link>
        </div>

        {/* Tenders List */}
        {tenders.length === 0 ? (
          <div className="card text-center py-12">
            <DocumentTextIcon className="h-16 w-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">{t('tenders.myTenders.noTenders')}</h3>
            <p className="text-gray-500 mb-6">{t('tenders.myTenders.startCreating')}</p>
            <Link to="/tenders/create" className="btn-primary">
              {t('tenders.myTenders.createNew')}
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {tenders.map((tender) => (
              <Link
                key={tender.id}
                to={`/tenders/${tender.id}`}
                className="card hover:shadow-lg transition-shadow block"
              >
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-xl font-semibold text-gray-900">{tender.title}</h3>
                      {getStatusBadge(tender.status)}
                    </div>

                    <p className="text-gray-600 mb-4 line-clamp-2">{tender.description}</p>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                      <div className="flex items-center text-gray-600">
                        <MapPinIcon className="h-4 w-4 ml-1" />
                        <span>{tender.city}</span>
                      </div>

                      <div className="flex items-center text-gray-600">
                        <CalendarIcon className="h-4 w-4 ml-1" />
                        <span>{t('tenders.myTenders.expires')}: {formatDate(tender.deadline)}</span>
                      </div>

                      <div className="flex items-center text-gray-600">
                        <EyeIcon className="h-4 w-4 ml-1" />
                        <span>{tender.views_count} {t('tenders.detail.views')}</span>
                      </div>

                      <div className="flex items-center text-gray-600">
                        <ChatBubbleLeftRightIcon className="h-4 w-4 ml-1" />
                        <span>{tender.proposals_count} {t('tenders.detail.proposals')}</span>
                      </div>
                    </div>

                    {tender.budget_min && tender.budget_max && (
                      <div className="mt-3 flex items-center text-gray-700">
                        <CurrencyDollarIcon className="h-4 w-4 ml-1" />
                        <span className="text-sm">
                          {t('tenders.myTenders.budget')}: {tender.budget_min.toLocaleString()} - {tender.budget_max.toLocaleString()} {t('products.sar')}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default MyTendersPage;

