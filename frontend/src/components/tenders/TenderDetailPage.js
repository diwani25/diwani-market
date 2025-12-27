/**
 * TenderDetailPage - تفاصيل المناقصة
 * ====================================
 * 
 * يعرض تفاصيل المناقصة الكاملة + قائمة العروض المقدمة + قبول عرض
 */

import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../App';
import { useToast } from '../ui/toast';
import axios from '../../config/axios/interceptors';
import {
  DocumentTextIcon,
  MapPinIcon,
  CalendarIcon,
  CurrencyDollarIcon,
  EyeIcon,
  ChatBubbleLeftRightIcon,
  CheckCircleIcon,
  ClockIcon,
  XCircleIcon,
  ArrowLeftIcon,
  PaperClipIcon,
  PlusCircleIcon
} from '@heroicons/react/24/outline';
import SubmitProposalModal from './SubmitProposalModal';

const TenderDetailPage = () => {
  const { t } = useTranslation();
  const { id } = useParams();
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [tender, setTender] = useState(null);
  const [proposals, setProposals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [acceptingProposal, setAcceptingProposal] = useState(null);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const isOwner = user && tender && user.id === tender.user_id;
  const isVendor = user && (user.role === 'supplier' || user.role === 'vendor');

  useEffect(() => {
    fetchTenderDetails();
    fetchProposals();
  }, [id]);

  const fetchTenderDetails = async () => {
    try {
      const response = await axios.get(`/tenders/tenders/${id}`);
      setTender(response.data);
    } catch (error) {
      console.error('Error fetching tender:', error);
      toast.error(t('toast.error'), t('tenders.detail.errorLoadingTender'));
      navigate('/tenders/my');
    } finally {
      setLoading(false);
    }
  };

  const fetchProposals = async () => {
    try {
      const response = await axios.get(`/tenders/tenders/${id}/proposals`);
      // Only owner can see all proposals
      // We rely on backend policy, but frontend should handle errors gracefully
      setProposals(response.data?.items || response.data || []);
    } catch (error) {
      // If 403, it means not owner. Vendors might see their own proposals via a different endpoint or just empty logic here
      console.error('Error fetching proposals:', error);
    }
  };

  const handleProposalSubmitted = (newProposal) => {
    // If vendor submits, we might redirect or show success.
    // For now, just close modal
    setShowSubmitModal(false);
    // Optionally fetch capabilities if they can see their own
  };

  const handleAcceptProposal = async (proposalId, deliveryAddressId = null) => {
    if (!window.confirm(t('tenders.messages.acceptConfirm'))) {
      return;
    }

    setAcceptingProposal(proposalId);

    try {
      const response = await axios.post(
        `/tenders/tenders/proposals/${proposalId}/accept`,
        {
          delivery_address_id: deliveryAddressId,
          delivery_type: 'standard',
          payment_method: 'card'
        }
      );

      if (response.data.success) {
        toast.success(t('tenders.messages.acceptSuccess'), t('tenders.messages.redirectToPayment'));

        // ⚠️ CRITICAL: نقل المستخدم لصفحة الدفع
        if (response.data.payment_url) {
          window.location.href = response.data.payment_url;
        } else {
          // إذا لم يكن هناك payment_url، ننقل لصفحة الطلبات
          navigate('/orders');
        }
      }
    } catch (error) {
      console.error('Error accepting proposal:', error);
      const errorMessage = error.response?.data?.error || t('tenders.messages.errorAccepting');
      toast.error(t('toast.error'), errorMessage);
    } finally {
      setAcceptingProposal(null);
    }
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

  const getStatusBadge = (status) => {
    const badges = {
      draft: { color: 'bg-gray-100 text-gray-800', label: t('tenders.status.draft') },
      open: { color: 'bg-green-100 text-green-800', label: t('tenders.status.open') },
      closed: { color: 'bg-gray-100 text-gray-800', label: t('tenders.status.closed') },
      awarded: { color: 'bg-blue-100 text-blue-800', label: t('tenders.status.awarded') },
      cancelled: { color: 'bg-red-100 text-red-800', label: t('tenders.status.cancelled') }
    };

    const badge = badges[status] || badges.draft;
    return (
      <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${badge.color}`}>
        {badge.label}
      </span>
    );
  };

  const getProposalStatusBadge = (status) => {
    const badges = {
      pending: { color: 'bg-yellow-100 text-yellow-800', label: t('tenders.status.pending'), icon: ClockIcon },
      awaiting_payment: { color: 'bg-blue-100 text-blue-800', label: t('tenders.status.awaitingPayment'), icon: ClockIcon },
      accepted: { color: 'bg-green-100 text-green-800', label: t('tenders.status.accepted'), icon: CheckCircleIcon },
      rejected: { color: 'bg-red-100 text-red-800', label: t('tenders.status.rejected'), icon: XCircleIcon },
      withdrawn: { color: 'bg-gray-100 text-gray-800', label: t('tenders.status.withdrawn'), icon: XCircleIcon }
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

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!tender) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-6">
          <Link
            to="/tenders/my"
            className="inline-flex items-center text-gray-600 hover:text-gray-900 mb-4"
          >
            <ArrowLeftIcon className="h-5 w-5 ml-1" />
            {t('tenders.detail.backToTenders')}
          </Link>

          <div className="flex justify-between items-start">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">{tender.title}</h1>
              <div className="flex items-center mt-2 space-x-4 space-x-reverse">
                {getStatusBadge(tender.status)}
                <span className="text-gray-600 text-sm">
                  <EyeIcon className="h-4 w-4 inline ml-1" />
                  {tender.views_count} {t('tenders.detail.views')}
                </span>
                <span className="text-gray-600 text-sm">
                  <ChatBubbleLeftRightIcon className="h-4 w-4 inline ml-1" />
                  {tender.proposals_count} {t('tenders.detail.proposals')}
                </span>
              </div>
            </div>

            {isOwner && tender.status === 'draft' && (
              <Link
                to={`/tenders/${id}/publish`}
                className="btn-primary"
              >
                {t('tenders.detail.publishTender')}
              </Link>
            )}

            {isVendor && tender.status === 'open' && (
              <button
                onClick={() => setShowSubmitModal(true)}
                className="btn-primary flex items-center"
              >
                <PlusCircleIcon className="h-5 w-5 ml-2" />
                {t('tenders.submitProposal.title')}
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Tender Details */}
          <div className="lg:col-span-2 space-y-6">
            {/* Description */}
            <div className="card">
              <div className="card-header">
                <h2 className="text-lg font-semibold text-gray-900">{t('tenders.detail.detailedDescription')}</h2>
              </div>
              <div className="card-body">
                <p className="text-gray-700 whitespace-pre-wrap">{tender.description}</p>
              </div>
            </div>

            {/* Location */}
            <div className="card">
              <div className="card-header">
                <h2 className="text-lg font-semibold text-gray-900 flex items-center">
                  <MapPinIcon className="h-5 w-5 ml-2" />
                  {t('tenders.detail.projectLocation')}
                </h2>
              </div>
              <div className="card-body">
                <p className="text-gray-700">{tender.location_address}</p>
                <p className="text-gray-600 text-sm mt-2">
                  {tender.city} {tender.district ? `- ${tender.district}` : ''}
                </p>
              </div>
            </div>

            {/* Budget & Dates */}
            <div className="card">
              <div className="card-header">
                <h2 className="text-lg font-semibold text-gray-900">{t('tenders.detail.financialInfo')}</h2>
              </div>
              <div className="card-body">
                <div className="grid grid-cols-2 gap-4">
                  {tender.budget_min && tender.budget_max && (
                    <div>
                      <span className="text-gray-600 text-sm">{t('tenders.detail.budget')}:</span>
                      <p className="font-semibold text-gray-900">
                        {tender.budget_min.toLocaleString()} - {tender.budget_max.toLocaleString()} {t('products.sar')}
                      </p>
                    </div>
                  )}

                  <div>
                    <span className="text-gray-600 text-sm">{t('tenders.detail.closingDate')}:</span>
                    <p className="font-semibold text-gray-900">
                      {formatDate(tender.deadline)}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Attachments */}
            {tender.attachments && tender.attachments.length > 0 && (
              <div className="card">
                <div className="card-header">
                  <h2 className="text-lg font-semibold text-gray-900 flex items-center">
                    <PaperClipIcon className="h-5 w-5 ml-2" />
                    {t('tenders.detail.attachedFiles')}
                  </h2>
                </div>
                <div className="card-body">
                  <div className="space-y-2">
                    {tender.attachments.map((file, index) => (
                      <a
                        key={index}
                        href={file}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center text-blue-600 hover:text-blue-800"
                      >
                        <PaperClipIcon className="h-4 w-4 ml-2" />
                        {file.split('/').pop()}
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Proposals Sidebar - Visible to Owner Only */}
          {isOwner && (
            <div className="lg:col-span-1">
              <div className="card sticky top-4">
                <div className="card-header">
                  <h2 className="text-lg font-semibold text-gray-900">
                    {t('tenders.detail.submittedProposals')} ({proposals.length})
                  </h2>
                </div>
                <div className="card-body">
                  {proposals.length === 0 ? (
                    <div className="text-center py-8">
                      <ChatBubbleLeftRightIcon className="h-12 w-12 text-gray-400 mx-auto mb-2" />
                      <p className="text-gray-500 text-sm">{t('tenders.detail.noProposalsYet')}</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {proposals
                        .sort((a, b) => a.price - b.price) // ترتيب حسب السعر
                        .map((proposal) => (
                          <div
                            key={proposal.id}
                            className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow"
                          >
                            <div className="flex justify-between items-start mb-2">
                              <div>
                                <h3 className="font-semibold text-gray-900">
                                  {proposal.vendor_name}
                                </h3>
                                {getProposalStatusBadge(proposal.status)}
                              </div>
                            </div>

                            <div className="mt-3">
                              <p className="text-2xl font-bold text-blue-600">
                                {proposal.price.toLocaleString()} {proposal.currency}
                              </p>
                              {proposal.notes && (
                                <p className="text-sm text-gray-600 mt-2">{proposal.notes}</p>
                              )}
                            </div>

                            {tender.status === 'open' && proposal.status === 'pending' && (
                              <button
                                onClick={() => handleAcceptProposal(proposal.id)}
                                disabled={acceptingProposal === proposal.id}
                                className="w-full btn-primary mt-4 flex items-center justify-center"
                              >
                                {acceptingProposal === proposal.id ? (
                                  <>
                                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white ml-2"></div>
                                    {t('tenders.detail.accepting')}
                                  </>
                                ) : (
                                  <>
                                    <CheckCircleIcon className="h-5 w-5 ml-2" />
                                    {t('tenders.detail.acceptAndPay')}
                                  </>
                                )}
                              </button>
                            )}

                            {proposal.status === 'awaiting_payment' && (
                              <div className="mt-4 p-3 bg-blue-50 rounded-lg">
                                <p className="text-xs text-blue-800 text-center">
                                  ⏳ {t('tenders.detail.awaitingPaymentCompletion')}
                                </p>
                              </div>
                            )}

                            {proposal.status === 'accepted' && (
                              <div className="mt-4 p-3 bg-green-50 rounded-lg">
                                <p className="text-xs text-green-800 text-center">
                                  ✅ {t('tenders.detail.proposalAccepted')}
                                </p>
                              </div>
                            )}
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Submit Proposal Modal */}
        {isVendor && (
          <SubmitProposalModal
            isOpen={showSubmitModal}
            onClose={() => setShowSubmitModal(false)}
            tender={tender}
            onSuccess={handleProposalSubmitted}
          />
        )}
      </div>
    </div>
  );
};

export default TenderDetailPage;


