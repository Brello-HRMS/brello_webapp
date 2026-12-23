import { Paperclip } from 'lucide-react';

import {
  formatDay,
  formatDayRange,
  formatDays,
  formatMoney,
  formatTimeOfDay,
  CORRECTION_TYPE_LABELS,
} from './format';
import styles from './approvalColumns.module.scss';
import { Clip, Person, RequestedTimes } from './cells';

import type { ColumnDef } from '@tanstack/react-table';
import type { LeaveRequestItem } from '../../../types/leaveRequest';
import type { AdminTimesheetEntry } from '../../project/types/timesheetType';
import type { Reimbursement } from '../../reimbursement/types/reimbursementTypes';
import type { AdminCorrectionRequest, OfferApprovalRow } from '../types';

export const leaveColumns: ColumnDef<LeaveRequestItem, unknown>[] = [
  {
    id: 'employee',
    header: 'Employee',
    cell: ({ row }) => (
      <Person
        name={row.original.employee_name}
        sub={row.original.department_name ?? row.original.employee_code}
      />
    ),
  },
  { id: 'type', header: 'Leave type', accessorKey: 'leave_type_name' },
  {
    id: 'dates',
    header: 'Dates',
    cell: ({ row }) => formatDayRange(row.original.from_date, row.original.to_date),
  },
  {
    id: 'days',
    header: 'Days',
    cell: ({ row }) => <span className={styles.mono}>{formatDays(row.original.total_days)}</span>,
  },
  { id: 'reason', header: 'Reason', cell: ({ row }) => <Clip text={row.original.reason} /> },
  {
    id: 'submitted',
    header: 'Requested on',
    cell: ({ row }) => formatDay(row.original.submitted_at),
  },
];

export const correctionColumns: ColumnDef<AdminCorrectionRequest, unknown>[] = [
  {
    id: 'employee',
    header: 'Employee',
    cell: ({ row }) => (
      <Person name={row.original.employee_name ?? ''} sub={row.original.employee_code} />
    ),
  },
  {
    id: 'date',
    header: 'Day',
    cell: ({ row }) => (
      <div className={styles.person}>
        <span>{formatDay(row.original.attendance_date ?? row.original.auto_checkout_at)}</span>
        <span className={styles.chip}>
          {CORRECTION_TYPE_LABELS[row.original.correction_type ?? 'AUTO_CHECKOUT']}
        </span>
      </div>
    ),
  },
  {
    id: 'requested',
    header: 'Requested times',
    cell: ({ row }) => <RequestedTimes request={row.original} />,
  },
  {
    id: 'reason',
    header: 'Reason',
    cell: ({ row }) => <Clip text={row.original.employee_reason} />,
  },
  {
    id: 'submitted',
    header: 'Requested on',
    cell: ({ row }) => formatDay(row.original.created_at),
  },
];

export const reimbursementColumns: ColumnDef<Reimbursement, unknown>[] = [
  {
    id: 'employee',
    header: 'Employee',
    cell: ({ row }) => (
      <Person name={row.original.employee?.name ?? ''} sub={row.original.employee?.employee_code} />
    ),
  },
  {
    id: 'claim',
    header: 'Claim',
    cell: ({ row }) => (
      <div className={styles.person}>
        <span className={styles.primary}>{row.original.title}</span>
        {row.original.expense_description && (
          <span className={styles.secondary}>{row.original.expense_description}</span>
        )}
      </div>
    ),
  },
  {
    id: 'amount',
    header: 'Amount',
    cell: ({ row }) => (
      <span className={styles.mono}>
        {formatMoney(row.original.amount, row.original.currency || 'INR')}
      </span>
    ),
  },
  {
    id: 'expenseDate',
    header: 'Expense date',
    cell: ({ row }) => formatDay(row.original.expense_date),
  },
  {
    id: 'receipts',
    header: 'Receipts',
    cell: ({ row }) => {
      const count = row.original.attachments?.length ?? 0;
      return count ? (
        <span className={styles.chip}>
          <Paperclip size={12} aria-hidden />
          {count}
        </span>
      ) : (
        <span className={styles.muted}>None</span>
      );
    },
  },
];

export const timesheetColumns: ColumnDef<AdminTimesheetEntry, unknown>[] = [
  {
    id: 'employee',
    header: 'Employee',
    cell: ({ row }) => <Person name={row.original.employee_name} />,
  },
  { id: 'project', header: 'Project', accessorKey: 'project_name' },
  { id: 'date', header: 'Date', cell: ({ row }) => formatDay(row.original.entry_date) },
  {
    id: 'time',
    header: 'Time',
    cell: ({ row }) => (
      <div className={styles.person}>
        <span className={styles.mono}>{row.original.worked_hours}</span>
        {row.original.start_time && row.original.end_time ? (
          <span className={styles.secondary}>
            {formatTimeOfDay(row.original.start_time)} – {formatTimeOfDay(row.original.end_time)}
          </span>
        ) : (
          <span className={styles.secondary}>Hours only</span>
        )}
      </div>
    ),
  },
  { id: 'task', header: 'Task', cell: ({ row }) => <Clip text={row.original.task_description} /> },
];

export const offerColumns: ColumnDef<OfferApprovalRow, unknown>[] = [
  {
    id: 'candidate',
    header: 'Candidate',
    cell: ({ row }) => {
      const c = row.original.offer.candidate;
      return (
        <Person
          name={c ? `${c.first_name} ${c.last_name ?? ''}`.trim() : ''}
          sub={row.original.offer.offer_number}
        />
      );
    },
  },
  {
    id: 'position',
    header: 'Position',
    cell: ({ row }) => row.original.offer.position || '—',
  },
  {
    id: 'ctc',
    header: 'Annual CTC',
    cell: ({ row }) => (
      <span className={styles.mono}>{formatMoney(row.original.offer.ctc_annual)}</span>
    ),
  },
  {
    id: 'joining',
    header: 'Joining date',
    cell: ({ row }) => formatDay(row.original.offer.joining_date),
  },
  {
    id: 'step',
    header: 'Your step',
    cell: ({ row }) => (
      <span className={styles.chip}>
        {row.original.step.role_name} · step {row.original.step.step_order}
      </span>
    ),
  },
];
