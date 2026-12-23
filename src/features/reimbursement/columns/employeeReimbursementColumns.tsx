import { Pencil, Trash2, Paperclip } from 'lucide-react';

import { formatINR } from '../../../utils/numberUtils';
import { resolveAssetUrl } from '../../../utils/assetUrl';
import { REIMBURSEMENT_CATEGORY_LABELS, ReimbursementStatus } from '../types/reimbursementTypes';

import styles from './employeeReimbursementColumns.module.scss';

import type { Reimbursement } from '../types/reimbursementTypes';
import type { ColumnDef } from '@tanstack/react-table';

interface EmployeeReimbursementColumnsProps {
  onEdit: (reimbursement: Reimbursement) => void;
  onDelete: (reimbursement: Reimbursement) => void;
}

const renderStatusBadge = (status: ReimbursementStatus) => {
  const cls =
    status === ReimbursementStatus.APPROVED
      ? styles.statusApproved
      : status === ReimbursementStatus.REJECTED
        ? styles.statusRejected
        : styles.statusPending;

  const label =
    status === ReimbursementStatus.APPROVED
      ? '✓ Approved'
      : status === ReimbursementStatus.REJECTED
        ? '✕ Rejected'
        : '⊙ Pending';

  return <span className={`${styles.statusBadge} ${cls}`}>{label}</span>;
};

export const employeeReimbursementColumns = ({
  onEdit,
  onDelete,
}: EmployeeReimbursementColumnsProps): ColumnDef<Reimbursement>[] => [
  {
    id: 'title',
    header: 'Title',
    size: 240,
    cell: (info) => (
      <div className={styles.stackTight}>
        <span className={styles.titleCell}>{info.row.original.title}</span>
        {(info.row.original.category || info.row.original.expense_description) && (
          <span className={styles.subText}>
            {[
              info.row.original.category
                ? REIMBURSEMENT_CATEGORY_LABELS[info.row.original.category]
                : null,
              info.row.original.expense_description,
            ]
              .filter(Boolean)
              .join(' · ')}
          </span>
        )}
      </div>
    ),
  },
  {
    id: 'amount',
    header: 'Amount',
    size: 110,
    cell: (info) => (
      <span className={styles.amountCell}>{formatINR(info.row.original.amount)}</span>
    ),
  },
  {
    id: 'expense_date',
    header: 'Date',
    size: 115,
    cell: (info) => {
      const d = new Date(info.row.original.expense_date);
      return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    },
  },
  {
    id: 'attachments',
    header: 'Attachments',
    size: 160,
    cell: (info) => {
      const attachments = info.row.original.attachments ?? [];
      if (attachments.length === 0) {
        return <span className={styles.attachmentCount}>0 files</span>;
      }
      return (
        <div className={styles.stackTight}>
          <span className={styles.attachmentCount}>
            <Paperclip size={13} />
            {attachments.length} file{attachments.length !== 1 ? 's' : ''}
          </span>
          {attachments.map((att, idx) =>
            att.url ? (
              <a
                key={att.id || idx}
                href={resolveAssetUrl(att.url) ?? att.url}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.attachmentLink}
              >
                {att.original_name || `Receipt ${idx + 1}`}
              </a>
            ) : null,
          )}
        </div>
      );
    },
  },
  {
    id: 'status',
    header: 'Status',
    size: 170,
    cell: (info) => (
      <div className={styles.statusCell}>
        {renderStatusBadge(info.row.original.reimb_status)}
        {info.row.original.reimb_status === ReimbursementStatus.REJECTED &&
          info.row.original.rejection_reason && (
            <span className={styles.rejectionReason}>
              Reason: {info.row.original.rejection_reason}
            </span>
          )}
      </div>
    ),
  },
  {
    id: 'payout',
    header: 'Payout',
    size: 115,
    cell: (info) =>
      info.row.original.is_paid ? (
        <span className={styles.paidText}>
          Paid
          {info.row.original.paid_at
            ? ` (${new Date(info.row.original.paid_at).toLocaleDateString('en-IN', {
                day: '2-digit',
                month: 'short',
              })})`
            : ''}
        </span>
      ) : (
        <span className={styles.unpaidText}>Unpaid</span>
      ),
  },
  {
    id: 'actions',
    header: 'Action',
    size: 100,
    cell: (info) => {
      const isPending =
        info.row.original.reimb_status === ReimbursementStatus.PENDING &&
        !info.row.original.is_paid;
      return (
        <div className={styles.actions}>
          {isPending && (
            <>
              <button
                className={styles.actionBtn}
                onClick={() => onEdit(info.row.original)}
                title="Edit"
              >
                <Pencil size={14} />
              </button>
              <button
                className={`${styles.actionBtn} ${styles.deleteBtn}`}
                onClick={() => onDelete(info.row.original)}
                title="Delete"
              >
                <Trash2 size={14} />
              </button>
            </>
          )}
        </div>
      );
    },
  },
];
