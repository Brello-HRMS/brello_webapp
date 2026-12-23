import type { Offer, OfferApprovalStep } from '../offer-management/types/offerTypes';

export const APPROVAL_TABS = [
  'leave',
  'corrections',
  'reimbursements',
  'timesheets',
  'offers',
] as const;

export type ApprovalTabKey = (typeof APPROVAL_TABS)[number];

export const tabId = (key: ApprovalTabKey) => `approvals-tab-${key}`;
export const panelId = (key: ApprovalTabKey) => `approvals-panel-${key}`;

export const isApprovalTab = (value: string | null): value is ApprovalTabKey =>
  !!value && (APPROVAL_TABS as readonly string[]).includes(value);

export type CorrectionStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CLOSED';

export type CorrectionType =
  | 'AUTO_CHECKOUT'
  | 'MISSED_CHECK_IN'
  | 'MISSED_CHECK_OUT'
  | 'WRONG_TIME'
  | 'ABSENT';

/** Row returned by GET /attendance/admin/correction-requests */
export interface AdminCorrectionRequest {
  id: string;
  attendance_record_id: string | null;
  attendance_session_id: string | null;
  employee_id: string;
  employee_name?: string;
  employee_code?: string | null;
  attendance_date?: string | null;
  /** AUTO_CHECKOUT for auto-checkout disputes; otherwise a "fix this day" request. */
  correction_type?: CorrectionType;
  requested_check_in_at?: string | null;
  requested_check_out_at: string | null;
  auto_checkout_at: string | null;
  auto_worked_minutes: number;
  /** What the day showed when the request was raised (day fixes). */
  original_check_in_at?: string | null;
  original_check_out_at?: string | null;
  original_status?: string | null;
  employee_reason: string;
  approval_status: CorrectionStatus;
  reviewer_notes?: string | null;
  created_at: string;
}

export interface AdminCorrectionList {
  data: AdminCorrectionRequest[];
  total: number;
}

/** Offers come back as { step, offer }; flattened so every queue row has an `id`. */
export interface OfferApprovalRow {
  id: string;
  offer: Offer;
  step: OfferApprovalStep;
}

/** What every tab exposes to the page: its rows plus loading/error state. */
export interface ApprovalQueueState<T> {
  items: T[];
  total: number;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
}
