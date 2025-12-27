/**
 * MyProposalsPage - عروضي المقدمة
 * =================================
 * 
 * يعرض جميع العروض التي قدمها المورد مع Countdown Timer
 */

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../App';
import { useToast } from '../ui/toast';
import axios from '../../config/axios/interceptors';
import {
  DocumentTextIcon,
  ClockIcon,
  CheckCircleIcon,
  XCircleIcon,
  CurrencyDollarIcon,
  EyeIcon
} from '@heroicons/react/24/outline';

const MyProposalsPage = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  
  const [proposals, setProposals] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchProposals();
    
    // تحديث Countdown كل دقيقة
    const interval = setInterval(() => {
      setProposals(prev => [...prev]); // Force re-render
    }, 60000);
    
    return () => clearInterval(interval);
  }, []);

  const fetchProposals = async () => {
    try {
      const response = await axios.get('/tenders/tenders/my-proposals');
      setProposals(response.data?.items || response.data || []);
    } catch (error) {
      console.error('Error fetching proposals:', error);
      toast.error('خطأ', 'حدث خطأ في تحميل العروض');
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status) => {
    const badges = {
      pending: { color: 'bg-yellow-100 text-yellow-800', label: 'قيد المراجعة', icon: ClockIcon },
      awaiting_payment: { color: 'bg-blue-100 text-blue-800', label: 'بانتظار الدفع', icon: ClockIcon },
      accepted: { color: 'bg-green-100 text-green-800', label: 'مقبول', icon: CheckCircleIcon },
      rejected: { color: 'bg-red-100 text-red-800', label: 'مرفوض', icon: XCircleIcon },
      withdrawn: { color: 'bg-gray-100 text-gray-800', label: 'منسحب', icon: XCircleIcon },
      expired: { color: 'bg-gray-100 text-gray-800', label: 'منتهي الصلاحية', icon: XCircleIcon }
    };
    
    const badge = badges[status] || badges.pending;
    const Icon = badge.icon;
    
    return (
      <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${badge.color}`}>
        <Icon className="h-4 w-4 ml-1" />
        {badge.label}
      </span>
    );
  };

  const getTimeRemaining = (expiresAt) => {
    if (!expiresAt) return null;
    
    const now = new Date();
    const expiry = new Date(expiresAt);
    const diff = expiry - now;
    
    if (diff <= 0) return { expired: true, text: 'منتهي الصلاحية' };
    
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    
    if (hours > 24) {
      const days = Math.floor(hours / 24);
      return { expired: false, text: `${days} يوم متبقي` };
    }
    
    return { expired: false, text: `${hours} ساعة و ${minutes} دقيقة متبقية` };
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
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">عروضي المقدمة</h1>
          <p className="text-gray-600 mt-2">جميع العروض التي قدمتها للمناقصات</p>
        </div>

        {/* Proposals List */}
        {proposals.length === 0 ? (
          <div className="card text-center py-12">
            <DocumentTextIcon className="h-16 w-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">لا توجد عروض</h3>
            <p className="text-gray-500 mb-6">ابدأ بتقديم عروض على المناقصات المتاحة</p>
            <Link to="/tenders/opportunities" className="btn-primary">
              عرض الفرص المتاحة
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {proposals.map((proposal) => {
              const timeRemaining = getTimeRemaining(proposal.expires_at);
              
              return (
                <div key={proposal.id} className="card">
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-2">
                        <Link
                          to={`/tenders/${proposal.tender_id}/details`}
                          className="text-xl font-semibold text-gray-900 hover:text-blue-600"
                        >
                          {proposal.tender_title || 'مناقصة'}
                        </Link>
                        {getStatusBadge(proposal.status)}
                      </div>
                      
                      <div className="mt-4">
                        <p className="text-2xl font-bold text-blue-600 mb-2">
                          {proposal.price.toLocaleString()} {proposal.currency}
                        </p>
                        
                        {proposal.notes && (
                          <p className="text-gray-600 mb-4">{proposal.notes}</p>
                        )}
                      </div>
                      
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
                        <div className="flex items-center text-gray-600">
                          <EyeIcon className="h-4 w-4 ml-1" />
                          <span>تم التقديم: {formatDate(proposal.created_at)}</span>
                        </div>
                        
                        {timeRemaining && (
                          <div className={`flex items-center ${
                            timeRemaining.expired ? 'text-red-600' : 'text-gray-600'
                          }`}>
                            <ClockIcon className="h-4 w-4 ml-1" />
                            <span>{timeRemaining.text}</span>
                          </div>
                        )}
                        
                        {proposal.status === 'awaiting_payment' && (
                          <div className="col-span-2 md:col-span-1">
                            <div className="p-2 bg-blue-50 rounded-lg">
                              <p className="text-xs text-blue-800 text-center">
                                ⏳ العميل بانتظار الدفع...
                              </p>
                            </div>
                          </div>
                        )}
                        
                        {proposal.status === 'accepted' && (
                          <div className="col-span-2 md:col-span-1">
                            <div className="p-2 bg-green-50 rounded-lg">
                              <p className="text-xs text-green-800 text-center flex items-center justify-center gap-1">
                                <CheckCircleIcon className="h-4 w-4" />
                                <span>تم قبول العرض - تم إنشاء الطلب</span>
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                    
                    <Link
                      to={`/tenders/${proposal.tender_id}/details`}
                      className="btn-secondary flex-shrink-0 mr-4"
                    >
                      عرض التفاصيل
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default MyProposalsPage;


