import React, { useEffect, useRef, useState } from 'react';
import {
  Loader2,
  Download,
  CreditCard,
  FileText,
  ChevronLeft,
  ChevronRight,
  X,
  Mail,
  Building2,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { z } from 'zod';

import { PageHeader } from '../../components/common/PageHeader/PageHeader';
import { Button } from '../../components/ui/Button/Button';
import { Input } from '../../components/ui/Input/Input';
import { Modal } from '../../components/common/Modal/Modal';
import { PaymentSuccessModal } from '../../features/billing/components/PaymentSuccessModal/PaymentSuccessModal';
import { EMAIL_REGEX, GSTIN_REGEX, zodErrorsToFieldMap } from '../../utils/validation';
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
  useBillingProfile,
  useUpsertBillingProfile,
} from '../../features/billing/hooks';
import { verifyPaymentLink } from '../../features/billing/api';
import { openPaymentLinkInSameTab } from '../../features/billing/hooks/useRazorpay';
import { showToast } from '../../features/ToastFeature/ShowToast';
import { getAuthUser } from '../../utils/authUtils';
import { InvoiceStatus } from '../../features/billing/types';

import styles from './BillingInvoicePage.module.scss';

import type { ApiError } from '../../types/common';
import type {
  Invoice,
  UpsertBillingProfileRequest,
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

const ALL_STATUSES = Object.values(InvoiceStatus);
const PAGE_LIMIT = 10;
const inFlightVerifyCallbacks = new Map<string, Promise<VerifyPaymentResponse>>();

const billingProfileSchema = z.object({
  legal_business_name: z
    .string()
    .trim()
    .max(150, 'Business name must be at most 150 characters')
    .optional(),
  gst_number: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .refine(
      (v) => !v || GSTIN_REGEX.test(v),
      'Enter a valid 15-character GSTIN (e.g. 29ABCDE1234F1Z5)',
    )
    .optional(),
  billing_email: z
    .string()
    .trim()
    .refine((v) => !v || EMAIL_REGEX.test(v), 'Enter a valid billing email')
    .optional(),
  billing_address: z.string().trim().max(300, 'Address must be at most 300 characters').optional(),
  state: z.string().trim().max(100, 'State must be at most 100 characters').optional(),
  pincode: z
    .string()
    .trim()
    .refine((v) => !v || /^\d{6}$/.test(v), 'Enter a valid 6-digit pincode')
    .optional(),
  country: z.string().trim().max(100, 'Country is too long').optional(),
});

// ── Component ─────────────────────────────────────────────────────────────────

const BillingInvoicePage: React.FC = () => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlInvoiceId = searchParams.get('id') || '';
  const authUser = getAuthUser();

  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<InvoiceStatus | undefined>(undefined);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [payingInvoiceId, setPayingInvoiceId] = useState<string | null>(null);
  const [settledCallbackKey, setSettledCallbackKey] = useState<string | null>(null);
  const [successData, setSuccessData] = useState<VerifyPaymentData | null>(null);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileForm, setProfileForm] = useState<UpsertBillingProfileRequest>({});
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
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

  const { data: currentInvoiceRes, isLoading: isCurrentLoading } = useCurrentInvoice();
  const { data: listRes, isLoading: isListLoading } = useInvoiceList({
    page,
    limit: PAGE_LIMIT,
    invoice_status: statusFilter,
  });

  const currentOpenInvoice = currentInvoiceRes?.data ?? null;
  const invoices = listRes?.data?.data ?? [];
  const total = listRes?.data?.total ?? 0;
  const totalPages = Math.ceil(total / PAGE_LIMIT);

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
  const { data: profileRes, isLoading: isProfileLoading } = useBillingProfile(profileModalOpen);
  const { mutate: saveProfile, isPending: isSavingProfile } = useUpsertBillingProfile();

  const resolvedProfile: UpsertBillingProfileRequest = {
    legal_business_name:
      profileForm.legal_business_name ?? profileRes?.data?.legal_business_name ?? '',
    gst_number: profileForm.gst_number ?? profileRes?.data?.gst_number ?? '',
    billing_address: profileForm.billing_address ?? profileRes?.data?.billing_address ?? '',
    state: profileForm.state ?? profileRes?.data?.state ?? '',
    country: profileForm.country ?? profileRes?.data?.country ?? '',
    pincode: profileForm.pincode ?? profileRes?.data?.pincode ?? '',
    billing_email: profileForm.billing_email ?? profileRes?.data?.billing_email ?? '',
  };

  const isPaymentInFlight = isCreatingLink || isVerifyingLink;
  const latestPaidInvoice = invoices.find((inv) => inv.invoice_status === InvoiceStatus.PAID);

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

  const handlePayInvoice = (targetInvoice: Invoice) => {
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

  const handleDownloadPdf = (invoiceId: string) => {
    setDownloadingId(invoiceId);
    fetchPdf(invoiceId, {
      onSuccess: (res) => {
        window.open(res.data.url, '_blank', 'noopener,noreferrer');
      },
      onSettled: () => setDownloadingId(null),
    });
  };

  const handleOpenInvoice = (id: string) => {
    setSearchParams({ id });
  };

  const handleCloseModal = () => {
    setSearchParams({});
  };

  const handleFilterChange = (status: InvoiceStatus | undefined) => {
    setStatusFilter(status);
    setPage(1);
  };

  // ── Loading ────────────────────────────────────────────────────────────────

  if (isCurrentLoading && isListLoading) {
    return (
      <div className={styles.page}>
        <PageHeader
          title="Invoices"
          subtitle="View your billing history, pay open invoices, and download receipts."
        />
        <div className={styles.loader}>
          <Loader2 className={styles.spin} size={32} />
        </div>
      </div>
    );
  }

  // ── Completely empty ───────────────────────────────────────────────────────

  if (
    invoices.length === 0 &&
    !currentOpenInvoice &&
    !statusFilter &&
    !modalInvoice &&
    !isVerifyingLink &&
    !successData
  ) {
    return (
      <div className={styles.page}>
        <PageHeader
          title="Invoices"
          subtitle="View your billing history, pay open invoices, and download receipts."
        />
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

  const modalDue = modalInvoice ? getDueLabel(modalInvoice.due_date) : null;
  const modalCanPay = !!modalInvoice && isPayableStatus(modalInvoice.invoice_status);
  const showModalDueBadge =
    !!modalInvoice &&
    modalInvoice.invoice_status !== InvoiceStatus.PAID &&
    modalInvoice.invoice_status !== InvoiceStatus.CANCELLED;

  return (
    <div className={styles.page}>
      <PageHeader
        title="Invoices"
        subtitle="View your billing history, pay open invoices, and download receipts."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setProfileForm({});
              setProfileModalOpen(true);
            }}
          >
            <Building2 size={14} />
            Billing Profile
          </Button>
        }
      />

      {isVerifyingLink && !!razorpayLinkId && (
        <div className={styles.verifyingBanner} data-testid="verifying-payment-banner">
          <Loader2 size={18} className={styles.spin} />
          <span>Confirming your Razorpay payment, please wait…</span>
        </div>
      )}

      {/* ── KPI Summary Row ─────────────────────────────────────────────────── */}
      <div className={styles.summaryGrid}>
        <div
          className={`${styles.summaryCard} ${currentOpenInvoice ? styles.summaryCardAlert : ''}`}
          data-testid="open-balance-card"
        >
          <div className={styles.summaryMeta}>
            <span className={styles.summaryLabel}>Open Balance</span>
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
              Pay Now
            </Button>
          )}
        </div>

        <div className={styles.summaryCard}>
          <div className={styles.summaryMeta}>
            <span className={styles.summaryLabel}>Total Invoices</span>
            <span className={styles.summaryValue}>{total}</span>
            <span className={styles.summarySub}>Click any invoice to view or download</span>
          </div>
        </div>

        <div className={styles.summaryCard}>
          <div className={styles.summaryMeta}>
            <span className={styles.summaryLabel}>Latest Paid</span>
            <span className={styles.summaryValue}>
              {latestPaidInvoice ? fmtCurrency(latestPaidInvoice.total) : '-'}
            </span>
            <span className={styles.summarySub}>
              {latestPaidInvoice
                ? `${latestPaidInvoice.invoice_number} · ${fmtDate(latestPaidInvoice.paid_at ?? latestPaidInvoice.invoice_date)}`
                : 'No paid invoices yet'}
            </span>
          </div>
          {latestPaidInvoice && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleDownloadPdf(latestPaidInvoice.id)}
              isLoading={isDownloadingPdf && downloadingId === latestPaidInvoice.id}
            >
              <Download size={14} />
              PDF
            </Button>
          )}
        </div>
      </div>

      {/* ── All Invoices Table ──────────────────────────────────────────────── */}
      <div className={styles.tableSection} data-testid="invoice-history-section">
        <div className={styles.tableHeaderBar}>
          <h3 className={styles.sectionTitle}>All Invoices</h3>
          <div className={styles.filterBar}>
            <button
              className={`${styles.filterBtn} ${!statusFilter ? styles.filterActive : ''}`}
              onClick={() => handleFilterChange(undefined)}
            >
              All
            </button>
            {ALL_STATUSES.map((s) => (
              <button
                key={s}
                className={`${styles.filterBtn} ${statusFilter === s ? styles.filterActive : ''}`}
                onClick={() => handleFilterChange(s)}
              >
                {STATUS_LABELS[s]}
              </button>
            ))}
          </div>
        </div>

        {invoices.length === 0 ? (
          <div className={styles.emptyState}>
            <FileText size={40} className={styles.emptyIcon} />
            <h3 className={styles.emptyTitle}>No invoices found</h3>
            <p className={styles.emptyDesc}>
              {statusFilter
                ? `No ${STATUS_LABELS[statusFilter].toLowerCase()} invoices to show.`
                : 'Your invoice history will appear here once invoices are generated.'}
            </p>
          </div>
        ) : (
          <>
            <div className={styles.tableScroll}>
              <table className={styles.historyTable}>
                <thead>
                  <tr>
                    <th className={styles.th}>Invoice No.</th>
                    <th className={styles.th}>Plan</th>
                    <th className={styles.th}>Invoice Date</th>
                    <th className={styles.th}>Due / Paid Date</th>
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
      <Modal
        isOpen={!!modalInvoice}
        onClose={handleCloseModal}
        showCloseIcon={false}
        className={styles.invoiceModal}
      >
        {modalInvoice && (
          <div className={styles.modalBody} data-testid="invoice-detail-modal">
            <div className={styles.modalHeader}>
              <div className={styles.modalHeaderLeft}>
                <h3 className={styles.modalTitle} data-testid="selected-invoice-meta">
                  Invoice {modalInvoice.invoice_number}
                </h3>
                <p className={styles.modalSub}>
                  {modalInvoice.plan_name_snapshot} ({modalInvoice.billing_cycle})
                </p>
              </div>
              <div className={styles.modalHeaderRight}>
                <span
                  className={`${styles.statusBadge} ${STATUS_CLASS[modalInvoice.invoice_status]}`}
                >
                  {STATUS_LABELS[modalInvoice.invoice_status]}
                </span>
                <button
                  type="button"
                  className={styles.modalCloseBtn}
                  onClick={handleCloseModal}
                  aria-label="Close modal"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className={styles.modalMetaGrid}>
              <div className={styles.modalMetaItem}>
                <span className={styles.metaLabel}>Invoice Date</span>
                <span className={styles.metaValue}>{fmtDate(modalInvoice.invoice_date)}</span>
              </div>
              <div className={styles.modalMetaItem}>
                <span className={styles.metaLabel}>
                  {modalInvoice.paid_at ? 'Paid Date' : 'Due Date'}
                </span>
                <span className={styles.metaValue}>
                  {fmtDate(modalInvoice.paid_at ?? modalInvoice.due_date)}
                </span>
                {showModalDueBadge && modalDue && (
                  <span className={`${styles.dueBadge} ${styles[`due_${modalDue.variant}`]}`}>
                    {modalDue.label}
                  </span>
                )}
              </div>
              <div className={styles.modalMetaItem}>
                <span className={styles.metaLabel}>Employees</span>
                <span className={styles.metaValue}>{modalInvoice.employee_count_snapshot}</span>
              </div>
            </div>

            <div className={styles.breakdownWrap}>
              <table className={styles.breakdownTable}>
                <thead>
                  <tr>
                    <th className={styles.thDesc}>Description</th>
                    <th className={styles.thNum}>Qty</th>
                    <th className={styles.thNum}>Unit Price</th>
                    <th className={styles.thNum}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {(modalInvoice.line_items ?? []).map((item) => (
                    <tr key={item.id}>
                      <td className={styles.tdDesc}>{item.line_description}</td>
                      <td className={styles.tdNum}>{item.quantity}</td>
                      <td className={styles.tdNum}>{fmtCurrency(item.unit_price)}</td>
                      <td className={styles.tdNum}>{fmtCurrency(item.amount)}</td>
                    </tr>
                  ))}

                  {(!modalInvoice.line_items || modalInvoice.line_items.length === 0) && (
                    <tr>
                      <td className={styles.tdDesc}>
                        {modalInvoice.plan_name_snapshot} Plan Users
                      </td>
                      <td className={styles.tdNum}>{modalInvoice.employee_count_snapshot}</td>
                      <td className={styles.tdNum}>
                        {fmtCurrency(modalInvoice.price_per_employee)}
                      </td>
                      <td className={styles.tdNum}>{fmtCurrency(modalInvoice.subtotal)}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className={styles.taxBox}>
              <div className={styles.taxRow}>
                <span>Subtotal</span>
                <span>{fmtCurrency(modalInvoice.subtotal)}</span>
              </div>
              <div className={styles.taxRow}>
                <span>GST ({modalInvoice.gst_rate}%)</span>
                <span>{fmtCurrency(modalInvoice.gst_amount)}</span>
              </div>
              <div className={styles.taxTotalRow}>
                <span>Total</span>
                <span>{fmtCurrency(modalInvoice.total)}</span>
              </div>
            </div>

            <div className={styles.modalFooter}>
              <Button
                variant="outline"
                size="md"
                onClick={() => sendEmail({ invoiceId: modalInvoice.id })}
                isLoading={isSendingEmail}
                disabled={isSendingEmail}
              >
                <Mail size={16} />
                Send Email
              </Button>
              <Button
                variant="outline"
                size="md"
                onClick={() => handleDownloadPdf(modalInvoice.id)}
                isLoading={isDownloadingPdf && downloadingId === modalInvoice.id}
                disabled={isDownloadingPdf && downloadingId === modalInvoice.id}
              >
                <Download size={16} />
                Download Pdf
              </Button>

              {modalCanPay && (
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => handlePayInvoice(modalInvoice)}
                  isLoading={isCreatingLink && payingInvoiceId === modalInvoice.id}
                  disabled={isPaymentInFlight}
                >
                  <CreditCard size={16} />
                  {isCreatingLink && payingInvoiceId === modalInvoice.id
                    ? 'Redirecting…'
                    : 'Pay Now'}
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* ── Billing Profile Modal ──────────────────────────────────────────── */}
      <Modal
        isOpen={profileModalOpen}
        onClose={() => {
          setProfileErrors({});
          setProfileModalOpen(false);
        }}
        showCloseIcon={true}
      >
        <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 600 }}>Billing Profile</h3>
          {isProfileLoading ? (
            <div style={{ padding: '24px', textAlign: 'center' }}>Loading billing profile…</div>
          ) : (
            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                const parsed = billingProfileSchema.safeParse(resolvedProfile);
                if (!parsed.success) {
                  setProfileErrors(zodErrorsToFieldMap(parsed.error));
                  return;
                }
                setProfileErrors({});
                saveProfile(
                  {
                    ...resolvedProfile,
                    legal_business_name: parsed.data.legal_business_name || undefined,
                    gst_number: parsed.data.gst_number || undefined,
                    billing_email: parsed.data.billing_email || undefined,
                    billing_address: parsed.data.billing_address || undefined,
                    state: parsed.data.state || undefined,
                    pincode: parsed.data.pincode || undefined,
                    country: parsed.data.country || undefined,
                  },
                  {
                    onSuccess: () => setProfileModalOpen(false),
                  },
                );
              }}
              style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}
            >
              <Input
                label="Legal Business Name"
                value={resolvedProfile.legal_business_name ?? ''}
                onChange={(e) => {
                  setProfileForm((f) => ({ ...f, legal_business_name: e.target.value }));
                  if (profileErrors.legal_business_name)
                    setProfileErrors((prev) => ({ ...prev, legal_business_name: '' }));
                }}
                error={profileErrors.legal_business_name}
              />
              <Input
                label="GSTIN"
                value={resolvedProfile.gst_number ?? ''}
                onChange={(e) => {
                  setProfileForm((f) => ({ ...f, gst_number: e.target.value }));
                  if (profileErrors.gst_number)
                    setProfileErrors((prev) => ({ ...prev, gst_number: '' }));
                }}
                error={profileErrors.gst_number}
              />
              <Input
                label="Billing Email"
                type="email"
                value={resolvedProfile.billing_email ?? ''}
                onChange={(e) => {
                  setProfileForm((f) => ({ ...f, billing_email: e.target.value }));
                  if (profileErrors.billing_email)
                    setProfileErrors((prev) => ({ ...prev, billing_email: '' }));
                }}
                error={profileErrors.billing_email}
              />
              <Input
                label="Billing Address"
                value={resolvedProfile.billing_address ?? ''}
                onChange={(e) => {
                  setProfileForm((f) => ({ ...f, billing_address: e.target.value }));
                  if (profileErrors.billing_address)
                    setProfileErrors((prev) => ({ ...prev, billing_address: '' }));
                }}
                error={profileErrors.billing_address}
              />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <Input
                  label="State"
                  value={resolvedProfile.state ?? ''}
                  onChange={(e) => {
                    setProfileForm((f) => ({ ...f, state: e.target.value }));
                    if (profileErrors.state) setProfileErrors((prev) => ({ ...prev, state: '' }));
                  }}
                  error={profileErrors.state}
                />
                <Input
                  label="Pincode"
                  value={resolvedProfile.pincode ?? ''}
                  onChange={(e) => {
                    setProfileForm((f) => ({ ...f, pincode: e.target.value }));
                    if (profileErrors.pincode)
                      setProfileErrors((prev) => ({ ...prev, pincode: '' }));
                  }}
                  error={profileErrors.pincode}
                />
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: '8px',
                  marginTop: '8px',
                }}
              >
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSavingProfile}
                  onClick={() => {
                    setProfileErrors({});
                    setProfileModalOpen(false);
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary" isLoading={isSavingProfile}>
                  Save Profile
                </Button>
              </div>
            </form>
          )}
        </div>
      </Modal>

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
