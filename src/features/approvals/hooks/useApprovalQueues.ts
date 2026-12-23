import { useQuery } from '@tanstack/react-query';

import { getPendingApprovals as getPendingLeaveRequests } from '../../../api/leaveRequests';
import { ModuleCode } from '../../../enum/modules';
import { useModuleAccess } from '../../../hooks/useModuleAccess';
import { getPendingApprovals as getPendingOfferApprovals } from '../../offer-management/api/offer.api';
import { getAdminTimesheetEntries } from '../../project/api/timesheet';
import { getAllReimbursements } from '../../reimbursement/api/reimbursementApi';
import { ReimbursementStatus } from '../../reimbursement/types/reimbursementTypes';
import { getAdminCorrectionRequests } from '../api/correctionsApi';

import type { LeaveRequestItem } from '../../../types/leaveRequest';
import type { AdminTimesheetEntry } from '../../project/types/timesheetType';
import type { Reimbursement } from '../../reimbursement/types/reimbursementTypes';
import type {
  AdminCorrectionRequest,
  ApprovalQueueState,
  ApprovalTabKey,
  OfferApprovalRow,
} from '../types';

/** Servers cap list pages at 100; the inbox shows the oldest-first page of each queue. */
export const QUEUE_PAGE_SIZE = 100;

/**
 * Query keys deliberately share their prefix with each source module's own keys
 * (`leaveRequests`, `attendance`, `reimbursements`, `timesheet-admin`,
 * `offer-pending-approvals`) so an approval made on either page refreshes both.
 */
export const approvalQueryKeys = {
  leave: ['leaveRequests', 'pending', { page: 1, limit: QUEUE_PAGE_SIZE }] as const,
  corrections: [
    'attendance',
    'admin',
    'correction-requests',
    { approval_status: 'PENDING', limit: QUEUE_PAGE_SIZE },
  ] as const,
  reimbursements: [
    'reimbursements',
    'admin',
    { status: ReimbursementStatus.PENDING, page: 1, limit: QUEUE_PAGE_SIZE },
  ] as const,
  timesheets: [
    'timesheet-admin',
    { status: 'PENDING_APPROVAL', page: 1, limit: QUEUE_PAGE_SIZE },
  ] as const,
  offers: ['offer-pending-approvals'] as const,
};

// Module-level so useModuleAccess' memo deps stay stable between renders.
const ATTENDANCE_CODES = [ModuleCode.ATTENDANCE, ModuleCode.ATTENDANCE_DAILY];
const OFFER_CODES = [ModuleCode.OFFER_CANDIDATES, ModuleCode.OFFER_APPROVALS];

export type ApprovalAccess = Record<ApprovalTabKey, boolean>;

/**
 * Which approval queues this user may act on — mirrors the server guards:
 * leave → LEAVE_REQUESTS:approve, corrections → ATTENDANCE:approve,
 * reimbursements → REIMBURSEMENT:update(edit), timesheets → PROJECT_TIMESHEET:approve,
 * offers → OFFER_CANDIDATES:approve.
 */
export const useApprovalAccess = (): { access: ApprovalAccess; isLoading: boolean } => {
  const leave = useModuleAccess(ModuleCode.LEAVE_REQUESTS);
  const attendance = useModuleAccess(ATTENDANCE_CODES);
  const reimbursement = useModuleAccess(ModuleCode.REIMBURSEMENT);
  const timesheet = useModuleAccess(ModuleCode.PROJECT_TIMESHEET);
  const offers = useModuleAccess(OFFER_CODES);

  return {
    access: {
      leave: leave.hasApproveAccess,
      corrections: attendance.hasApproveAccess,
      reimbursements: reimbursement.hasEditAccess,
      timesheets: timesheet.hasApproveAccess,
      offers: offers.hasApproveAccess,
    },
    // All five share one cached permissions query, so one flag is enough.
    isLoading: leave.isLoading,
  };
};

const toState = <T>(
  query: { isLoading: boolean; isError: boolean; refetch: () => unknown },
  items: T[] | undefined,
  total: number | undefined,
): ApprovalQueueState<T> => ({
  items: items ?? [],
  total: total ?? items?.length ?? 0,
  isLoading: query.isLoading,
  isError: query.isError,
  refetch: () => void query.refetch(),
});

export interface ApprovalQueues {
  leave: ApprovalQueueState<LeaveRequestItem>;
  corrections: ApprovalQueueState<AdminCorrectionRequest>;
  reimbursements: ApprovalQueueState<Reimbursement>;
  timesheets: ApprovalQueueState<AdminTimesheetEntry>;
  offers: ApprovalQueueState<OfferApprovalRow>;
}

/** Fetches the pending items of every queue the user can access. */
export const useApprovalQueues = (access: ApprovalAccess): ApprovalQueues => {
  const leave = useQuery({
    queryKey: approvalQueryKeys.leave,
    queryFn: () => getPendingLeaveRequests({ page: 1, limit: QUEUE_PAGE_SIZE }),
    enabled: access.leave,
  });

  const corrections = useQuery({
    queryKey: approvalQueryKeys.corrections,
    queryFn: () =>
      getAdminCorrectionRequests({ approval_status: 'PENDING', page: 1, limit: QUEUE_PAGE_SIZE }),
    enabled: access.corrections,
  });

  const reimbursements = useQuery({
    queryKey: approvalQueryKeys.reimbursements,
    queryFn: () =>
      getAllReimbursements({
        status: ReimbursementStatus.PENDING,
        page: 1,
        limit: QUEUE_PAGE_SIZE,
      }),
    enabled: access.reimbursements,
  });

  const timesheets = useQuery({
    queryKey: approvalQueryKeys.timesheets,
    queryFn: () =>
      getAdminTimesheetEntries({ status: 'PENDING_APPROVAL', page: 1, limit: QUEUE_PAGE_SIZE }),
    enabled: access.timesheets,
  });

  const offers = useQuery({
    queryKey: approvalQueryKeys.offers,
    queryFn: () => getPendingOfferApprovals(),
    enabled: access.offers,
  });

  const offerRows: OfferApprovalRow[] | undefined = offers.data?.data?.map(({ step, offer }) => ({
    id: offer.id,
    step,
    offer,
  }));

  return {
    leave: toState(leave, leave.data?.data, leave.data?.pagination?.total),
    corrections: toState(corrections, corrections.data?.data, corrections.data?.total),
    reimbursements: toState(
      reimbursements,
      reimbursements.data?.items,
      reimbursements.data?.pagination?.total,
    ),
    timesheets: toState(
      timesheets,
      timesheets.data?.data?.items,
      timesheets.data?.data?.pagination?.total,
    ),
    offers: toState(offers, offerRows, offerRows?.length),
  };
};

/**
 * Tab to show when the URL doesn't name a usable one: the first accessible tab
 * with pending items, else the first accessible tab (leave when it's allowed).
 */
export const pickDefaultTab = (
  order: readonly ApprovalTabKey[],
  access: ApprovalAccess,
  counts: Partial<Record<ApprovalTabKey, number>>,
): ApprovalTabKey | null => {
  const allowed = order.filter((tab) => access[tab]);
  return allowed.find((tab) => (counts[tab] ?? 0) > 0) ?? allowed[0] ?? null;
};
