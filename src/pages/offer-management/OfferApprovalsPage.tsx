import { useState, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { CheckCircle, XCircle, Clock, ChevronDown, ExternalLink } from 'lucide-react';

import { PageHeader, ListControls, Button, NoDataFound, ErrorState } from '../../components/common';
import {
  usePendingApprovals,
  useApproveOfferStep,
  useRejectOfferStep,
} from '../../features/offer-management/hooks/useOffers';

import styles from './OfferApprovalsPage.module.scss';

import type { Offer } from '../../features/offer-management/types/offerTypes';

const EMPLOYMENT_LABELS: Record<string, string> = {
  FULL_TIME: 'Full time',
  PART_TIME: 'Part time',
  CONTRACT: 'Contract',
  INTERNSHIP: 'Internship',
  CONSULTANT: 'Consultant',
};

/** What an approver needs to decide, shown inline so they never leave the queue. */
const OfferSummary = ({ offer }: { offer: Offer }) => {
  const rows: [string, string | null][] = [
    ['Employment type', offer.employment_type ? EMPLOYMENT_LABELS[offer.employment_type] : null],
    ['Joining date', offer.joining_date ? new Date(offer.joining_date).toLocaleDateString() : null],
    ['Work mode', offer.work_mode ? offer.work_mode.toLowerCase() : null],
    ['Location', offer.work_location],
    ['Probation', offer.probation_days != null ? `${offer.probation_days} days` : null],
    ['Notice period', offer.notice_period_days != null ? `${offer.notice_period_days} days` : null],
    ['Monthly take-home', offer.monthly_take_home ? formatCurrency(offer.monthly_take_home) : null],
  ];
  return (
    <div className={styles.summary}>
      <dl className={styles.summaryGrid}>
        {rows
          .filter(([, value]) => value)
          .map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
      </dl>
      {offer.salary_components?.length > 0 && (
        <table className={styles.summaryTable}>
          <thead>
            <tr>
              <th>Component</th>
              <th className={styles.right}>Annual</th>
            </tr>
          </thead>
          <tbody>
            {offer.salary_components.map((c) => (
              <tr key={c.name}>
                <td>{c.name}</td>
                <td className={styles.right}>{formatCurrency(c.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};

const formatCurrency = (amount: number | null | undefined) => {
  if (!amount) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
};

export default function OfferApprovalsPage() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Reject modal state
  const [rejectTargetId, setRejectTargetId] = useState<string | null>(null);
  const { register, watch, handleSubmit, reset } = useForm<{ comment: string }>({
    defaultValues: { comment: '' },
  });
  // eslint-disable-next-line react-hooks/incompatible-library
  const rejectReason = watch('comment');

  const { data: response, isLoading, isError, refetch } = usePendingApprovals();
  const pendingApprovals = useMemo(() => response?.data ?? [], [response]);
  const filteredApprovals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return pendingApprovals;
    return pendingApprovals.filter(({ offer, step }) => {
      const candidateName =
        `${offer.candidate?.first_name ?? ''} ${offer.candidate?.last_name ?? ''}`.toLowerCase();
      return (
        candidateName.includes(q) ||
        (offer.offer_number ?? '').toLowerCase().includes(q) ||
        (offer.position ?? '').toLowerCase().includes(q) ||
        (step.role_name ?? '').toLowerCase().includes(q)
      );
    });
  }, [pendingApprovals, searchQuery]);

  const approveMutation = useApproveOfferStep();
  const rejectMutation = useRejectOfferStep();

  const openRejectModal = (offerId: string) => {
    setRejectTargetId(offerId);
    reset({ comment: '' });
  };

  const closeRejectModal = () => {
    setRejectTargetId(null);
    reset({ comment: '' });
  };

  const confirmReject = handleSubmit((data) => {
    const trimmed = data.comment.trim();
    if (!rejectTargetId || !trimmed) return;
    rejectMutation.mutate(
      { id: rejectTargetId, comment: trimmed },
      { onSuccess: closeRejectModal },
    );
  });

  return (
    <div className={`${styles.page} ${isLoading ? styles.loading : ''}`}>
      <PageHeader
        title="My approvals"
        subtitle="Offers waiting for your approval before they can be sent."
        titleExtra={<Clock size={20} />}
      />

      <ListControls
        showSearch
        showFilters={false}
        showSort={false}
        showViewSwitcher={false}
        showMultiSelect={false}
        searchPlaceholder="Search by offer number or candidate..."
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
      />

      {isError ? (
        <ErrorState title="Couldn't load your approvals" onRetry={() => refetch()} />
      ) : filteredApprovals.length === 0 && !isLoading ? (
        <NoDataFound
          title={searchQuery.trim() ? 'No matches' : 'Nothing to approve'}
          description={
            searchQuery.trim()
              ? 'No pending approvals match your search.'
              : "You're all caught up — no offers are waiting for you."
          }
          buttonText={searchQuery.trim() ? 'Clear search' : undefined}
          onButtonClick={searchQuery.trim() ? () => setSearchQuery('') : undefined}
        />
      ) : (
        <div className={styles.approvalsList}>
          {filteredApprovals.map(({ step, offer }) => (
            <div key={offer.id} className={styles.approvalCard}>
              <div className={styles.cardHeader}>
                <div>
                  <h3 className={styles.candidateName}>
                    {offer.candidate?.first_name} {offer.candidate?.last_name}
                  </h3>
                  <div className={styles.offerMeta}>
                    <span className={styles.position}>{offer.position || 'Untitled position'}</span>
                    <span className={styles.dot}>•</span>
                    <span className={styles.offerNumber}>{offer.offer_number || 'Draft'}</span>
                  </div>
                </div>
                <div className={styles.compensationInfo}>
                  <div className={styles.ctcLabel}>Annual CTC</div>
                  <div className={styles.ctcValue}>{formatCurrency(offer.ctc_annual || 0)}</div>
                </div>
              </div>

              <div className={styles.stepInfo}>
                <p>
                  Your approval is needed as <strong>{step.role_name}</strong> (step{' '}
                  {step.step_order}).
                </p>
              </div>

              {expandedId === offer.id && (
                <>
                  <OfferSummary offer={offer} />
                  <button
                    type="button"
                    className={styles.openFull}
                    onClick={() =>
                      navigate(`/offer-management/offers/${offer.id}`, {
                        state: {
                          from: '/offer-management/approvals',
                          fromLabel: 'Back to approvals',
                        },
                      })
                    }
                  >
                    <ExternalLink size={14} /> Open full offer
                  </button>
                </>
              )}

              <div className={styles.cardActions}>
                <button
                  type="button"
                  className={styles.expandToggle}
                  aria-expanded={expandedId === offer.id}
                  onClick={() => setExpandedId((id) => (id === offer.id ? null : offer.id))}
                >
                  <ChevronDown
                    size={16}
                    className={expandedId === offer.id ? styles.chevronOpen : styles.chevron}
                  />
                  {expandedId === offer.id ? 'Hide details' : 'Show details'}
                </button>
                <div className={styles.actionButtons}>
                  <Button
                    variant="danger"
                    onClick={() => openRejectModal(offer.id)}
                    disabled={rejectMutation.isPending}
                  >
                    <XCircle size={16} /> Reject
                  </Button>
                  <Button
                    variant="primary"
                    onClick={() => approveMutation.mutate({ id: offer.id })}
                    disabled={approveMutation.isPending}
                  >
                    <CheckCircle size={16} /> Approve
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Reject modal */}
      {rejectTargetId && (
        <div className={styles.overlay}>
          <form className={styles.modal} onSubmit={confirmReject}>
            <h3>Reject offer</h3>
            <p>Tell the recruiter why. Your reason is saved in the offer's history.</p>
            <textarea
              className={styles.textarea}
              placeholder="e.g. Compensation exceeds budget approval..."
              {...register('comment')}
              rows={4}
            />
            <div className={styles.modalActions}>
              <Button
                type="button"
                variant="ghost"
                onClick={closeRejectModal}
                disabled={rejectMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="danger"
                disabled={!rejectReason?.trim() || rejectMutation.isPending}
              >
                {rejectMutation.isPending ? 'Rejecting...' : 'Confirm reject'}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
