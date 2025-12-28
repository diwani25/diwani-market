/**
 * OpportunitiesPage - الفرص المتاحة للمورد
 * ==========================================
 * 
 * يعرض المناقصات المطابقة مع Match Score و Countdown Timer
 */

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../App';
import { useToast } from '../ui/toast';
import axios from '../../config/axios/interceptors';
import {
  DocumentTextIcon,
  MapPinIcon,
  CalendarIcon,
  CurrencyDollarIcon,
  ClockIcon,
  ArrowRightIcon
} from '@heroicons/react/24/outline';

const OpportunitiesPage = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  
  const [opportunities, setOpportunities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all'); // all, hot, cold

  useEffect(() => {
    fetchOpportunities();
  }, []);

  const fetchOpportunities = async () => {
    try {
      const response = await axios.get('/tenders/tenders/opportunities');
      const data = response.data?.items || response.data || [];
      setOpportunities(data);
    } catch (error) {
      console.error('Error fetching opportunities:', error);
      toast.error('خطأ', 'حدث خطأ في تحميل الفرص');
    } finally {
      setLoading(false);
    }
  };

  const getMatchScoreColor = (score) => {
    if (score >= 80) return 'bg-green-500';
    if (score >= 60) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  const getOpportunityLevel = (score) => {
    if (score >= 80) return { label: 'عالية', color: 'text-green-600' };
    if (score >= 60) return { label: 'متوسطة', color: 'text-yellow-600' };
    return { label: 'منخفضة', color: 'text-red-600' };
  };

  const formatDate = (dateString) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('ar-SA', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const filteredOpportunities = opportunities.filter(opp => {
    if (filter === 'hot') return opp.match_score >= 80;
    if (filter === 'cold') return opp.match_score < 60;
    return true;
  });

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
          <h1 className="text-3xl font-bold text-gray-900">الفرص التجارية</h1>
          <p className="text-gray-600 mt-2">المناقصات المطابقة لنشاطك</p>
        </div>

        {/* Filters */}
        <div className="mb-6 flex space-x-4 space-x-reverse">
          <button
            onClick={() => setFilter('all')}
            className={`px-4 py-2 rounded-lg ${
              filter === 'all' ? 'bg-blue-600 text-white' : 'bg-white text-gray-700'
            }`}
          >
            الكل
          </button>
          <button
            onClick={() => setFilter('hot')}
            className={`px-4 py-2 rounded-lg ${
              filter === 'hot' ? 'bg-green-600 text-white' : 'bg-white text-gray-700'
            }`}
          >
            فرص ساخنة
          </button>
          <button
            onClick={() => setFilter('cold')}
            className={`px-4 py-2 rounded-lg ${
              filter === 'cold' ? 'bg-gray-600 text-white' : 'bg-white text-gray-700'
            }`}
          >
            فرص باردة
          </button>
        </div>

        {/* Opportunities List */}
        {filteredOpportunities.length === 0 ? (
          <div className="card text-center py-12">
            <DocumentTextIcon className="h-16 w-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">لا توجد فرص متاحة</h3>
            <p className="text-gray-500">سيتم إشعارك عند توفر مناقصات جديدة</p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredOpportunities.map((opp) => {
              const level = getOpportunityLevel(opp.match_score);
              
              return (
                <Link
                  key={opp.id}
                  to={`/tenders/${opp.id}/details`}
                  className="card hover:shadow-lg transition-shadow block"
                >
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="text-xl font-semibold text-gray-900">{opp.title}</h3>
                        <div className="flex items-center space-x-2 space-x-reverse">
                          {/* Match Score Bar */}
                          <div className="flex items-center">
                            <div className="w-24 bg-gray-200 rounded-full h-2 ml-2">
                              <div
                                className={`h-2 rounded-full ${getMatchScoreColor(opp.match_score)}`}
                                style={{ width: `${opp.match_score}%` }}
                              />
                            </div>
                            <span className="text-sm font-semibold text-gray-700">
                              {opp.match_score}%
                            </span>
                          </div>
                          
                          <span className={`text-sm font-semibold ${level.color}`}>
                            {level.label}
                          </span>
                        </div>
                      </div>
                      
                      <p className="text-gray-600 mb-4 line-clamp-2">{opp.description}</p>
                      
                      {/* Match Reasons */}
                      {opp.match_reasons && opp.match_reasons.length > 0 && (
                        <div className="mb-4 p-3 bg-gray-50 rounded-lg">
                          <p className="text-xs font-semibold text-gray-700 mb-2">سبب المطابقة:</p>
                          <ul className="space-y-1">
                            {opp.match_reasons.map((reason, index) => (
                              <li key={index} className="text-xs text-gray-600">
                                {reason}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                        <div className="flex items-center text-gray-600">
                          <MapPinIcon className="h-4 w-4 ml-1" />
                          <span>{opp.city}</span>
                        </div>
                        
                        <div className="flex items-center text-gray-600">
                          <CalendarIcon className="h-4 w-4 ml-1" />
                          <span>ينتهي: {formatDate(opp.deadline)}</span>
                        </div>
                        
                        {opp.budget_min && opp.budget_max && (
                          <div className="flex items-center text-gray-600">
                            <CurrencyDollarIcon className="h-4 w-4 ml-1" />
                            <span style={{ direction: 'ltr' }}>
                              {opp.budget_min.toLocaleString()} - {opp.budget_max.toLocaleString()} ر.س
                            </span>
                          </div>
                        )}
                        
                        <div className="flex items-center text-gray-600">
                          <ClockIcon className="h-4 w-4 ml-1" />
                          <span>{opp.proposals_count || 0} عرض</span>
                        </div>
                      </div>
                    </div>
                    
                    <ArrowRightIcon className="h-6 w-6 text-gray-400 flex-shrink-0 mr-4" />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default OpportunitiesPage;


