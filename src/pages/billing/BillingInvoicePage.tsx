import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Download, FileText, ChevronLeft, ChevronRight, Building2 } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { PageHeader } from '../../components/common/PageHeader/PageHeader';
import { Button } from '../../components/common/Button/Button';
import { ErrorState } from '../../components/common/ErrorState/ErrorState';
import { PaymentSuccessModal } from '../../features/billing/components/PaymentSuccessModal/PaymentSuccessModal';
import { InvoiceDetailModal } from '../../features/billing/components/InvoiceDetailModal/InvoiceDetailModal';
import { BillingProfileModal } from '../../features/billing/components/BillingProfileModal/BillingProfileModal';
import {
  SUBSCRIPTION_KEY,
  PLANS_KEY,
  CURRENT_INVOICE_KEY,
  INVOICE_LIST_KEY,
  useCurrentInvoice,
  useInvoice,
  useInvoiceList,
  useCreatePaymentLink,
  useInvoicePdfUrl,
  useSendInvoiceEmail,
} from '../../features/billing/hooks';
import { verifyPaymentLink } from '../../features/billing/api';
import { openPaymentLinkInSameTab } from '../../features/billing/hooks/useRazorpay';
import { useBillingProfileGate } from '../../features/billing/hooks/useBillingProfileGate';
import { downloadFile, invoiceFileName } from '../../features/billing/utils/downloadFile';
import { showToast } from '../../features/ToastFeature/ShowToast';
import { getAuthUser } from '../../utils/authUtils';
import { InvoiceStatus } from '../../features/billing/types';

import styles from './BillingInvoicePage.module.scss';

import type { ApiError } from '../../types/common';
import type {
  Invoice,
  VerifyPaymentData,
  VerifyPaymentResponse,
} from '../../features/billing/types';

// ── Helpers ───────────────────────────────────────────────────────────────────

const fmtDate = (dateStr: string) =>
  new Date(dateStr).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

const fmtCurrency = (amount: number | string) =>
  `₹${Number(amount).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const getDueLabel = (
  dueDateStr: string,
): { label: string; variant: 'warning' | 'danger' | 'success' } => {
  const diff = Math.ceil((new Date(dueDateStr).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  if (diff > 0) return { label: `Due in ${diff} day${diff === 1 ? '' : 's'}`, variant: 'warning' };
  if (diff === 0) return { label: 'Due today', variant: 'danger' };
  return {
    label: `Overdue by ${Math.abs(diff)} day${Math.abs(diff) === 1 ? '' : 's'}`,
    variant: 'danger',
  };
};

const isPayableStatus = (status: InvoiceStatus) =>
  status === InvoiceStatus.PENDING ||
  status === InvoiceStatus.FAILED ||
  status === InvoiceStatus.OVERDUE;

const STATUS_LABELS: Record<InvoiceStatus, string> = {
  [InvoiceStatus.PENDING]: 'Pending',
  [InvoiceStatus.PAID]: 'Paid',
  [InvoiceStatus.FAILED]: 'Failed',
  [InvoiceStatus.OVERDUE]: 'Overdue',
  [InvoiceStatus.CANCELLED]: 'Cancelled',
};

const STATUS_CLASS: Record<InvoiceStatus, string> = {
  [InvoiceStatus.PENDING]: styles.statusPending,
  [InvoiceStatus.PAID]: styles.statusPaid,
  [InvoiceStatus.FAILED]: styles.statusFailed,
  [InvoiceStatus.OVERDUE]: styles.statusOverdue,
  [InvoiceStatus.CANCELLED]: styles.statusCancelled,
};

type InvoiceFilter = 'all' | 'due' | 'paid';
const FILTERS: { value: InvoiceFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'due', label: 'Due' },
  { value: 'paid', label: 'Paid' },
];
const PAGE_LIMIT = 10;
/** The API filters by one status only, so "Due" loads recent invoices and filters here. */
const DUE_FETCH_LIMIT = 100;
const inFlightVerifyCallbacks = new Map<string, Promise<VerifyPaymentResponse>>();

// ── Component ─────────────────────────────────────────────────────────────────

const BillingInvoicePage: React.FC = () => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlInvoiceId = searchParams.get('id') || '';
  const authUser = getAuthUser();

  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<InvoiceFilter>('all');
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [payingInvoiceId, setPayingInvoiceId] = useState<string | null>(null);
  const [settledCallbackKey, setSettledCallbackKey] = useState<string | null>(null);
  const [successData, setSuccessData] = useState<VerifyPaymentData | null>(null);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const handledCallbackRef = useRef<Set<string>>(new Set());

  const razorpayLinkId = searchParams.get('razorpay_payment_link_id') || '';
  const razorpayPaymentId = searchParams.get('razorpay_payment_id') || '';
  const razorpayRefId = searchParams.get('razorpay_payment_link_reference_id') || '';
  const razorpayLinkStatus = searchParams.get('razorpay_payment_link_status') || '';
  const razorpaySignature = searchParams.get('razorpay_signature') || '';

  const callbackKey =
    razorpayLinkId && razorpayLinkStatus
      ? `${razorpayLinkId}:${razorpayPaymentId}:${razorpayLinkStatus}`
      : '';
  const isPaidCallback =
    razorpayLinkStatus === 'paid' &&
    Boolean(razorpayPaymentId && razorpayLinkId && razorpayRefId && razorpaySignature);
  const isVerifyingLink = isPaidCallback && settledCallbackKey !== callbackKey;

  const {
    data: currentInvoiceRes,
    isLoading: isCurrentLoading,
    isError: isCurrentError,
    refetch: refetchCurrent,
  } = useCurrentInvoice();
  const {
    data: listRes,
    isLoading: isListLoading,
    isError: isListError,
    refetch: refetchList,
  } = useInvoiceList(
    filter === 'due'
      ? { page: 1, limit: DUE_FETCH_LIMIT }
      : {
          page,
          limit: PAGE_LIMIT,
          invoice_status: filter === 'paid' ? InvoiceStatus.PAID : undefined,
        },
  );

  const currentOpenInvoice = currentInvoiceRes?.data ?? null;
  const fetchedInvoices = listRes?.data?.data ?? [];
  const invoices =
    filter === 'due'
      ? fetchedInvoices.filter((inv) => isPayableStatus(inv.invoice_status))
      : fetchedInvoices;
  const total = filter === 'due' ? invoices.length : (listRes?.data?.total ?? 0);
  const totalPages = filter === 'due' ? 1 : Math.ceil(total / PAGE_LIMIT);

  const { data: specificInvoiceRes } = useInvoice(urlInvoiceId);

  const modalInvoice: Invoice | null = urlInvoiceId
    ? (specificInvoiceRes?.data ??
      (currentOpenInvoice?.id === urlInvoiceId ? currentOpenInvoice : null) ??
      invoices.find((inv) => inv.id === urlInvoiceId) ??
      null)
    : null;

  const { mutate: createLink, isPending: isCreatingLink } = useCreatePaymentLink();
  const { mutate: fetchPdf, isPending: isDownloadingPdf } = useInvoicePdfUrl();
  const { mutate: sendEmail, isPending: isSendingEmail } = useSendInvoiceEmail();

  const { requireProfile, profileModal } = useBillingProfileGate();

  const isPaymentInFlight = isCreatingLink || isVerifyingLink;

  useEffect(() => {
    if (!callbackKey) return;
    if (handledCallbackRef.current.has(callbackKey)) return;

    if (isPaidCallback) {
      let cancelled = false;

      let pendingPromise = inFlightVerifyCallbacks.get(callbackKey);
      if (!pendingPromise) {
        pendingPromise = verifyPaymentLink({
          razorpay_payment_id: razorpayPaymentId,
          razorpay_payment_link_id: razorpayLinkId,
          razorpay_payment_link_reference_id: razorpayRefId,
          razorpay_payment_link_status: razorpayLinkStatus,
          razorpay_signature: razorpaySignature,
        }).finally(() => {
          inFlightVerifyCallbacks.delete(callbackKey);
        });
        inFlightVerifyCallbacks.set(callbackKey, pendingPromise);
      }

      pendingPromise
        .then((verifyRes) => {
          handledCallbackRef.current.add(callbackKey);
          qc.invalidateQueries({ queryKey: SUBSCRIPTION_KEY });
          qc.invalidateQueries({ queryKey: PLANS_KEY });
          qc.invalidateQueries({ queryKey: CURRENT_INVOICE_KEY });
          qc.invalidateQueries({ queryKey: INVOICE_LIST_KEY });
          if (cancelled) return;
          setSettledCallbackKey(callbackKey);
          setSearchParams({}, { replace: true });
          setSuccessData(verifyRes.data);
        })
        .catch((error: ApiError) => {
          handledCallbackRef.current.add(callbackKey);
          if (cancelled) return;
          setSettledCallbackKey(callbackKey);
          showToast(
            error?.data?.message ||
              'Payment verification failed. Please contact support if amount was deducted.',
            'error',
          );
          setSearchParams({}, { replace: true });
        });

      return () => {
        cancelled = true;
      };
    }

    handledCallbackRef.current.add(callbackKey);
    showToast('Payment was not completed. Please try again.', 'info');
    setSearchParams({}, { replace: true });
  }, [
    callbackKey,
    isPaidCallback,
    razorpayLinkId,
    razorpayPaymentId,
    razorpayRefId,
    razorpayLinkStatus,
    razorpaySignature,
    qc,
    setSearchParams,
  ]);

  const startPaymentLink = (targetInvoice: Invoice) => {
    setPayingInvoiceId(targetInvoice.id);
    createLink(targetInvoice.id, {
      onSuccess: (res) => {
        try {
          openPaymentLinkInSameTab(res.data.short_url);
        } catch (err: unknown) {
          setPayingInvoiceId(null);
          const msg = err instanceof Error ? err.message : 'Could not open payment link.';
          showToast(msg, 'error');
        }
      },
      onError: () => {
        setPayingInvoiceId(null);
      },
    });
  };

  const handlePayInvoice = (targetInvoice: Invoice) => {
    void requireProfile(() => startPaymentLink(targetInvoice));
  };

  const handleDownloadPdf = (invoiceId: string) => {
    const invoiceNumber =
      [modalInvoice, currentOpenInvoice, ...invoices].find((inv) => inv?.id === invoiceId)
        ?.invoice_number ?? null;
    setDownloadingId(invoiceId);
    fetchPdf(invoiceId, {
      onSuccess: (res) => downloadFile(res.data.url, invoiceFileName(invoiceNumber)),
      onSettled: () => setDownloadingId(null),
    });
  };

  const handleOpenInvoice = (id: string) => {
    setSearchParams({ id });
  };

  const handleCloseModal = () => {
    setSearchParams({});
  };

  const handleFilterChange = (next: InvoiceFilter) => {
    setFilter(next);
    setPage(1);
  };

  // ── Loading ────────────────────────────────────────────────────────────────

  if (isCurrentLoading && isListLoading) {
    return (
      <div className={styles.page}>
        <PageHeader title="Invoices" subtitle="Pay open invoices and download receipts." />
        <div className={styles.loader}>
          <Loader2 className={styles.spin} size={32} />
        </div>
      </div>
    );
  }

  // ── Error ──────────────────────────────────────────────────────────────────

  if (isCurrentError && isListError) {
    return (
      <div className={styles.page}>
        <PageHeader title="Invoices" subtitle="Pay open invoices and download receipts." />
        <ErrorState
          title="Couldn't load invoices"
          onRetry={() => {
            void refetchCurrent();
            void refetchList();
          }}
        />
      </div>
    );
  }

  // ── Completely empty ───────────────────────────────────────────────────────

  if (
    invoices.length === 0 &&
    !currentOpenInvoice &&
    filter === 'all' &&
    !isListError &&
    !modalInvoice &&
    !isVerifyingLink &&
    !successData
  ) {
    return (
      <div className={styles.page}>
        <PageHeader title="Invoices" subtitle="Pay open invoices and download receipts." />
        <div className={styles.emptyState}>
          <FileText size={48} className={styles.emptyIcon} />
          <h3 className={styles.emptyTitle}>No invoices yet</h3>
          <p className={styles.emptyDesc}>
            You have no billing invoices right now. Invoices for plan upgrades and renewals will
            appear here.
          </p>
        </div>
      </div>
    );
  }

  // ── Main View ──────────────────────────────────────────────────────────────

  return (
    <div className={styles.page}>
      <PageHeader
        title="Invoices"
        subtitle="Pay open invoices and download receipts."
        actions={
          <Button variant="outline" size="sm" onClick={() => setProfileModalOpen(true)}>
            <Building2 size={14} />
            Billing profile
          </Button>
        }
      />

      {isVerifyingLink && !!razorpayLinkId && (
        <div className={styles.verifyingBanner} data-testid="verifying-payment-banner">
          <Loader2 size={18} className={styles.spin} />
          <span>Confirming your Razorpay payment, please wait…</span>
        </div>
      )}

      {/* ── Open balance ────────────────────────────────────────────────────── */}
      <div className={styles.summaryGrid}>
        <div
          className={`${styles.summaryCard} ${currentOpenInvoice ? styles.summaryCardAlert : ''}`}
          data-testid="open-balance-card"
        >
          <div className={styles.summaryMeta}>
            <span className={styles.summaryLabel}>Open balance</span>
            <span className={styles.summaryValue}>
              {currentOpenInvoice ? fmtCurrency(currentOpenInvoice.total) : '₹0.00'}
            </span>
            <span className={styles.summarySub}>
              {currentOpenInvoice
                ? `${currentOpenInvoice.invoice_number} · Due ${fmtDate(currentOpenInvoice.due_date)}`
                : 'All invoices settled'}
            </span>
          </div>
          {currentOpenInvoice && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => handlePayInvoice(currentOpenInvoice)}
              isLoading={isCreatingLink && payingInvoiceId === currentOpenInvoice.id}
              disabled={isPaymentInFlight}
            >
              Pay now
            </Button>
          )}
        </div>
      </div>

      {/* ── All Invoices Table ──────────────────────────────────────────────── */}
      <div className={styles.tableSection} data-testid="invoice-history-section">
        <div className={styles.tableHeaderBar}>
          <h3 className={styles.sectionTitle}>All invoices</h3>
          <div className={styles.filterBar}>
            {FILTERS.map((f) => (
              <button
                key={f.value}
                className={`${styles.filterBtn} ${filter === f.value ? styles.filterActive : ''}`}
                onClick={() => handleFilterChange(f.value)}
                aria-pressed={filter === f.value}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {isListError ? (
          <ErrorState title="Couldn't load invoices" onRetry={() => void refetchList()} />
        ) : isListLoading ? (
          <div className={styles.loader}>
            <Loader2 className={styles.spin} size={24} />
          </div>
        ) : invoices.length === 0 ? (
          <div className={styles.emptyState}>
            <FileText size={40} className={styles.emptyIcon} />
            <h3 className={styles.emptyTitle}>No invoices found</h3>
            <p className={styles.emptyDesc}>
              {filter === 'due'
                ? 'Nothing to pay right now.'
                : filter === 'paid'
                  ? 'No paid invoices yet.'
                  : 'Your invoice history will appear here once invoices are generated.'}
            </p>
          </div>
        ) : (
          <>
            <div className={styles.tableScroll}>
              <table className={styles.historyTable}>
                <thead>
                  <tr>
                    <th className={styles.th}>Invoice</th>
                    <th className={styles.th}>Plan</th>
                    <th className={styles.th}>Invoice date</th>
                    <th className={styles.th}>Due / paid</th>
                    <th className={styles.th}>Amount</th>
                    <th className={styles.th}>Status</th>
                    <th className={styles.thAction}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((inv) => {
                    const isPayable = isPayableStatus(inv.invoice_status);
                    const isSelected = modalInvoice?.id === inv.id;
                    return (
                      <tr
                        key={inv.id}
                        onClick={() => handleOpenInvoice(inv.id)}
                        className={`${styles.historyRow} ${isSelected ? styles.selectedRow : ''}`}
                        data-testid={`invoice-row-${inv.invoice_number}`}
                      >
                        <td className={styles.td}>
                          <span className={styles.invoiceNum}>{inv.invoice_number}</span>
                        </td>
                        <td className={styles.td}>
                          <div className={styles.planCell}>
                            <span>{inv.plan_name_snapshot}</span>
                            <span className={styles.cycleSub}>{inv.billing_cycle}</span>
                          </div>
                        </td>
                        <td className={styles.td}>{fmtDate(inv.invoice_date)}</td>
                        <td className={styles.td}>
                          <div className={styles.dueDateCell}>
                            <span>{fmtDate(inv.due_date)}</span>
                            {inv.paid_at && (
                              <span className={styles.paidAt}>Paid {fmtDate(inv.paid_at)}</span>
                            )}
                          </div>
                        </td>
                        <td className={styles.tdAmount}>{fmtCurrency(inv.total)}</td>
                        <td className={styles.td}>
                          <span
                            className={`${styles.statusBadge} ${STATUS_CLASS[inv.invoice_status]}`}
                          >
                            {STATUS_LABELS[inv.invoice_status]}
                          </span>
                        </td>
                        <td className={styles.tdAction} onClick={(e) => e.stopPropagation()}>
                          <div className={styles.actionGroup}>
                            {isPayable && (
                              <Button
                                variant="primary"
                                size="sm"
                                onClick={() => handlePayInvoice(inv)}
                                isLoading={isCreatingLink && payingInvoiceId === inv.id}
                                disabled={isPaymentInFlight}
                              >
                                Pay
                              </Button>
                            )}
                            <button
                              className={styles.iconActionBtn}
                              onClick={() => handleDownloadPdf(inv.id)}
                              disabled={downloadingId === inv.id}
                              title="Download PDF"
                              aria-label={`Download invoice ${inv.invoice_number}`}
                            >
                              {downloadingId === inv.id ? (
                                <Loader2 size={15} className={styles.spin} />
                              ) : (
                                <Download size={15} />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className={styles.pagination}>
                <span className={styles.pageInfo}>
                  Page {page} of {totalPages} &nbsp;·&nbsp; {total} invoice
                  {total !== 1 ? 's' : ''}
                </span>
                <div className={styles.pageControls}>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((p) => p - 1)}
                    disabled={page === 1}
                  >
                    <ChevronLeft size={14} /> Prev
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((p) => p + 1)}
                    disabled={page === totalPages}
                  >
                    Next <ChevronRight size={14} />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* ── Invoice Detail Modal (on click or ?id=...) ──────────────────────── */}
      <InvoiceDetailModal
        invoice={modalInvoice}
        onClose={handleCloseModal}
        onSendEmail={(invoiceId) => sendEmail({ invoiceId })}
        onDownloadPdf={handleDownloadPdf}
        onPayInvoice={handlePayInvoice}
        isSendingEmail={isSendingEmail}
        isDownloading={Boolean(
          modalInvoice && isDownloadingPdf && downloadingId === modalInvoice.id,
        )}
        isPaying={Boolean(modalInvoice && isCreatingLink && payingInvoiceId === modalInvoice.id)}
        isPaymentInFlight={isPaymentInFlight}
        styles={styles}
        fmtDate={fmtDate}
        fmtCurrency={fmtCurrency}
        getDueLabel={getDueLabel}
        isPayableStatus={isPayableStatus}
        statusLabels={STATUS_LABELS}
        statusClass={STATUS_CLASS}
      />

      {profileModal}

      {/* ── Billing profile modal ──────────────────────────────────────────── */}
      <BillingProfileModal isOpen={profileModalOpen} onClose={() => setProfileModalOpen(false)} />

      {/* ── Payment Success Modal ──────────────────────────────────────────── */}
      {successData && (
        <PaymentSuccessModal
          isOpen={!!successData}
          data={successData}
          userEmail={authUser?.email ?? ''}
          onBackToBilling={() => {
            setSuccessData(null);
            navigate('/billing/plan');
          }}
        />
      )}
    </div>
  );
};

export default BillingInvoicePage;
