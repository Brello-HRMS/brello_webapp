import { ReimbursementStatus } from '../types/reimbursementTypes';

import type { EmployeeReimbursementQuery, Reimbursement } from '../types/reimbursementTypes';

/** One chip row replaces the separate status + payout filters. */
export type ReimbursementFilterKey = 'all' | 'pending' | 'approved_unpaid' | 'paid' | 'rejected';

export const REIMBURSEMENT_FILTERS: { key: ReimbursementFilterKey; label: string }[] = [
  { key: 'pending', label: 'Pending' },
  { key: 'approved_unpaid', label: 'Approved (unpaid)' },
  { key: 'paid', label: 'Paid' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'all', label: 'All' },
];

export const filterToQuery = (
  key: ReimbursementFilterKey,
): Pick<EmployeeReimbursementQuery, 'status' | 'is_paid'> => {
  switch (key) {
    case 'pending':
      return { status: ReimbursementStatus.PENDING };
    case 'approved_unpaid':
      return { status: ReimbursementStatus.APPROVED, is_paid: false };
    case 'paid':
      return { is_paid: true };
    case 'rejected':
      return { status: ReimbursementStatus.REJECTED };
    default:
      return {};
  }
};

export const isAwaitingDecision = (r: Reimbursement) =>
  r.reimb_status === ReimbursementStatus.PENDING;

export const isAwaitingPayment = (r: Reimbursement) =>
  r.reimb_status === ReimbursementStatus.APPROVED && !r.is_paid;
