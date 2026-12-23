import { Check, X, Wallet, Paperclip } from 'lucide-react';

import { Checkbox } from '../../../components/common/Checkbox/Checkbox';
import { getInitials } from '../../../utils/stringUtils';
import { formatINR } from '../../../utils/numberUtils';
import { REIMBURSEMENT_CATEGORY_LABELS, ReimbursementStatus } from '../types/reimbursementTypes';
import { isAwaitingDecision, isAwaitingPayment } from '../utils/statusFilters';

import styles from './adminReimbursementColumns.module.scss';

import type { Reimbursement } from '../types/reimbursementTypes';
import type { ColumnDef } from '@tanstack/react-table';

interface AdminReimbursementColumnsProps {
  /** @deprecated Row click opens the review drawer; kept for compatibility. */
  onEdit?: (reimbursement: Reimbursement) => void;
  onApprove?: (reimbursement: Reimbursement) => void;
  onReject?: (reimbursement: Reimbursement) => void;
  onMarkPaid?: (reimbursement: Reimbursement) => void;
  /** When given, a checkbox column is shown for bulk actions */
  selection?: {
    selectedIds: Set<string>;
    toggle: (id: string) => void;
    toggleAll: () => void;
    allSelected: boolean;
    someSelected: boolean;
  };
}

const renderStatusBadge = (r: Reimbursement) => {
  if (r.is_paid) {
    return <span className={`${styles.statusBadge} ${styles.statusPaid}`}>Paid</span>;
  }
  const cls =
    r.reimb_status === ReimbursementStatus.APPROVED
      ? styles.statusApproved
      : r.reimb_status === ReimbursementStatus.REJECTED
        ? styles.statusRejected
        : styles.statusPending;
  const label =
    r.reimb_status === ReimbursementStatus.APPROVED ? 'Approved · unpaid' : r.reimb_status;
  return <span className={`${styles.statusBadge} ${cls}`}>{label}</span>;
};

const stop = (e: React.SyntheticEvent) => e.stopPropagation();

export const adminReimbursementColumns = ({
  onApprove,
  onReject,
  onMarkPaid,
  selection,
}: AdminReimbursementColumnsProps): ColumnDef<Reimbursement>[] => [
  ...(selection
    ? ([
        {
          id: 'select',
          size: 44,
          header: () => (
            <Checkbox
              aria-label="Select all on this page"
              checked={selection.allSelected}
              indeterminate={!selection.allSelected && selection.someSelected}
              onChange={selection.toggleAll}
            />
          ),
          cell: (info) => (
            // The row itself opens the review drawer; keep checkbox clicks from reaching it
            <span onClick={stop}>
              <Checkbox
                aria-label={`Select ${info.row.original.title}`}
                checked={selection.selectedIds.has(info.row.original.id)}
                onChange={() => selection.toggle(info.row.original.id)}
              />
            </span>
          ),
        },
      ] as ColumnDef<Reimbursement>[])
    : []),
  {
    id: 'employee',
    header: 'Employee',
    size: 220,
    cell: (info) => {
      const emp = info.row.original.employee;
      const name = emp?.name ?? '—';
      return (
        <div className={styles.employeeCell}>
          <div className={styles.avatar}>{getInitials(name)}</div>
          <div className={styles.employeeInfo}>
            <span className={styles.employeeName}>{name}</span>
            {emp?.employee_code && (
              <span className={styles.employeeCode}>ID: {emp.employee_code}</span>
            )}
          </div>
        </div>
      );
    },
  },
  {
    id: 'title',
    header: 'Title',
    size: 200,
    cell: (info) => {
      const { title, category } = info.row.original;
      return (
        <span className={styles.titleCell}>
          <span>{title}</span>
          {category && (
            <span className={styles.categoryText}>{REIMBURSEMENT_CATEGORY_LABELS[category]}</span>
          )}
        </span>
      );
    },
  },
  {
    id: 'expense_date',
    header: 'Date',
    size: 120,
    cell: (info) => {
      const d = new Date(info.row.original.expense_date);
      return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    },
  },
  {
    id: 'amount',
    header: 'Amount',
    size: 120,
    cell: (info) => (
      <span className={styles.amountCell}>{formatINR(info.row.original.amount)}</span>
    ),
  },
  {
    id: 'status',
    header: 'Status',
    size: 130,
    cell: (info) => renderStatusBadge(info.row.original),
  },
  {
    id: 'attachments',
    header: 'Receipts',
    size: 90,
    cell: (info) => {
      const count = info.row.original.attachments?.length ?? 0;
      return count > 0 ? (
        <span className={styles.attachmentCount} title={`${count} receipt${count > 1 ? 's' : ''}`}>
          <Paperclip size={13} aria-hidden />
          {count}
        </span>
      ) : (
        <span className={styles.noAttachment}>None</span>
      );
    },
  },
  {
    id: 'action',
    header: '',
    size: 200,
    cell: (info) => {
      const r = info.row.original;
      if (isAwaitingDecision(r) && (onApprove || onReject)) {
        return (
          <div className={styles.rowActions} onClick={stop}>
            {onReject && (
              <button type="button" className={styles.rejectBtn} onClick={() => onReject(r)}>
                <X size={14} aria-hidden />
                Reject
              </button>
            )}
            {onApprove && (
              <button type="button" className={styles.approveBtn} onClick={() => onApprove(r)}>
                <Check size={14} aria-hidden />
                Approve
              </button>
            )}
          </div>
        );
      }
      if (isAwaitingPayment(r) && onMarkPaid) {
        return (
          <div className={styles.rowActions} onClick={stop}>
            <button type="button" className={styles.approveBtn} onClick={() => onMarkPaid(r)}>
              <Wallet size={14} aria-hidden />
              Mark paid
            </button>
          </div>
        );
      }
      return null;
    },
  },
];
