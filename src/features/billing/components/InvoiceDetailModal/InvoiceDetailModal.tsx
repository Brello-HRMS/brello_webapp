import React from 'react';
import { X, Mail, Download, CreditCard } from 'lucide-react';

import { Modal } from '../../../../components/common/Modal/Modal';
import { Button } from '../../../../components/common/Button/Button';
import { InvoiceStatus } from '../../types';

import type { Invoice } from '../../types';

interface InvoiceDetailModalProps {
  invoice: Invoice | null;
  onClose: () => void;
  onSendEmail: (invoiceId: string) => void;
  onDownloadPdf: (invoiceId: string) => void;
  onPayInvoice: (invoice: Invoice) => void;
  isSendingEmail: boolean;
  isDownloading: boolean;
  isPaying: boolean;
  isPaymentInFlight: boolean;
  styles: Record<string, string>;
  fmtDate: (iso: string) => string;
  fmtCurrency: (amount: number, currency?: string) => string;
  getDueLabel: (
    dueDateStr: string,
  ) => { label: string; variant: 'warning' | 'danger' | 'success' } | null;
  isPayableStatus: (status: InvoiceStatus) => boolean;
  statusLabels: Record<InvoiceStatus, string>;
  statusClass: Record<InvoiceStatus, string>;
}

/**
 * Renders the invoice breakdown, tax details, and action footer inside a modal.
 */
export const InvoiceDetailModal: React.FC<InvoiceDetailModalProps> = ({
  invoice,
  onClose,
  onSendEmail,
  onDownloadPdf,
  onPayInvoice,
  isSendingEmail,
  isDownloading,
  isPaying,
  isPaymentInFlight,
  styles,
  fmtDate,
  fmtCurrency,
  getDueLabel,
  isPayableStatus,
  statusLabels,
  statusClass,
}) => {
  const modalDue = invoice ? getDueLabel(invoice.due_date) : null;
  const modalCanPay = !!invoice && isPayableStatus(invoice.invoice_status);
  const showModalDueBadge =
    !!invoice &&
    invoice.invoice_status !== InvoiceStatus.PAID &&
    invoice.invoice_status !== InvoiceStatus.CANCELLED;

  return (
    <Modal
      isOpen={!!invoice}
      onClose={onClose}
      showCloseIcon={false}
      className={styles.invoiceModal}
    >
      {invoice && (
        <div className={styles.modalBody} data-testid="invoice-detail-modal">
          <div className={styles.modalHeader}>
            <div className={styles.modalHeaderLeft}>
              <h3 className={styles.modalTitle} data-testid="selected-invoice-meta">
                Invoice {invoice.invoice_number}
              </h3>
              <p className={styles.modalSub}>
                {invoice.plan_name_snapshot} ({invoice.billing_cycle})
              </p>
            </div>
            <div className={styles.modalHeaderRight}>
              <span className={`${styles.statusBadge} ${statusClass[invoice.invoice_status]}`}>
                {statusLabels[invoice.invoice_status]}
              </span>
              <button
                type="button"
                className={styles.modalCloseBtn}
                onClick={onClose}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          <div className={styles.modalMetaGrid}>
            <div className={styles.modalMetaItem}>
              <span className={styles.metaLabel}>Invoice date</span>
              <span className={styles.metaValue}>{fmtDate(invoice.invoice_date)}</span>
            </div>
            <div className={styles.modalMetaItem}>
              <span className={styles.metaLabel}>{invoice.paid_at ? 'Paid on' : 'Due on'}</span>
              <span className={styles.metaValue}>
                {fmtDate(invoice.paid_at ?? invoice.due_date)}
              </span>
              {showModalDueBadge && modalDue && (
                <span className={`${styles.dueBadge} ${styles[`due_${modalDue.variant}`]}`}>
                  {modalDue.label}
                </span>
              )}
            </div>
            <div className={styles.modalMetaItem}>
              <span className={styles.metaLabel}>Employees</span>
              <span className={styles.metaValue}>{invoice.employee_count_snapshot}</span>
            </div>
          </div>

          <div className={styles.breakdownWrap}>
            <table className={styles.breakdownTable}>
              <thead>
                <tr>
                  <th className={styles.thDesc}>Description</th>
                  <th className={styles.thNum}>Qty</th>
                  <th className={styles.thNum}>Unit price</th>
                  <th className={styles.thNum}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {(invoice.line_items ?? []).map((item) => (
                  <tr key={item.id}>
                    <td className={styles.tdDesc}>{item.line_description}</td>
                    <td className={styles.tdNum}>{item.quantity}</td>
                    <td className={styles.tdNum}>{fmtCurrency(item.unit_price)}</td>
                    <td className={styles.tdNum}>{fmtCurrency(item.amount)}</td>
                  </tr>
                ))}

                {(!invoice.line_items || invoice.line_items.length === 0) && (
                  <tr>
                    <td className={styles.tdDesc}>{invoice.plan_name_snapshot} Plan Users</td>
                    <td className={styles.tdNum}>{invoice.employee_count_snapshot}</td>
                    <td className={styles.tdNum}>{fmtCurrency(invoice.price_per_employee)}</td>
                    <td className={styles.tdNum}>{fmtCurrency(invoice.subtotal)}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className={styles.taxBox}>
            <div className={styles.taxRow}>
              <span>Subtotal</span>
              <span>{fmtCurrency(invoice.subtotal)}</span>
            </div>
            <div className={styles.taxRow}>
              <span>GST ({invoice.gst_rate}%)</span>
              <span>{fmtCurrency(invoice.gst_amount)}</span>
            </div>
            <div className={styles.taxTotalRow}>
              <span>Total</span>
              <span>{fmtCurrency(invoice.total)}</span>
            </div>
          </div>

          <div className={styles.modalFooter}>
            <Button
              variant="outline"
              size="md"
              onClick={() => onSendEmail(invoice.id)}
              isLoading={isSendingEmail}
              disabled={isSendingEmail}
            >
              <Mail size={16} />
              Email invoice
            </Button>
            <Button
              variant="outline"
              size="md"
              onClick={() => onDownloadPdf(invoice.id)}
              isLoading={isDownloading}
              disabled={isDownloading}
            >
              <Download size={16} />
              Download PDF
            </Button>

            {modalCanPay && (
              <Button
                variant="primary"
                size="md"
                onClick={() => onPayInvoice(invoice)}
                isLoading={isPaying}
                disabled={isPaymentInFlight}
              >
                <CreditCard size={16} />
                {isPaying ? 'Redirecting…' : 'Pay now'}
              </Button>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
};
