import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';

import { approveLeaveRequest, rejectLeaveRequest } from '../../../api/leaveRequests';
import { approveOfferStep, rejectOfferStep } from '../../offer-management/api/offer.api';
import { approveTimesheetEntry, rejectTimesheetEntry } from '../../project/api/timesheet';
import {
  revertReimbursementDecision,
  updateReimbursementStatus,
} from '../../reimbursement/api/reimbursementApi';
import { revertLeaveDecision } from '../../leave-management/api/leaveDecisionApi';
import { ReimbursementStatus } from '../../reimbursement/types/reimbursementTypes';
import { approveCorrectionRequest, rejectCorrectionRequest } from '../api/correctionsApi';

import type { ApprovalTabKey } from '../types';

export interface ReasonRule {
  required: boolean;
  minLength: number;
  maxLength: number;
}

interface ActionConfig {
  approve: (id: string) => Promise<unknown>;
  reject: (id: string, reason: string) => Promise<unknown>;
  reason: ReasonRule;
  /** Source-module query keys to refresh (their pages + dashboard counts). */
  invalidate: QueryKey[];
  /** Puts a just-decided item back to pending (server-side undo window). */
  revert?: (id: string) => Promise<unknown>;
}

const DASHBOARD_KEY: QueryKey = ['dashboard'];

export const APPROVAL_ACTIONS: Record<ApprovalTabKey, ActionConfig> = {
  leave: {
    approve: (id) => approveLeaveRequest(id),
    reject: (id, reason) => rejectLeaveRequest(id, reason),
    // Server: RejectRequestDto @Length(5, 500)
    reason: { required: true, minLength: 5, maxLength: 500 },
    invalidate: [['leaveRequests'], ['leaveRequest'], ['leaveBalances'], DASHBOARD_KEY],
    revert: (id) => revertLeaveDecision(id),
  },
  corrections: {
    approve: (id) => approveCorrectionRequest(id),
    reject: (id, reason) => rejectCorrectionRequest(id, reason),
    reason: { required: false, minLength: 0, maxLength: 500 },
    // ['attendance'] covers this queue, daily preview and employees' own lists.
    invalidate: [['attendance'], DASHBOARD_KEY],
  },
  reimbursements: {
    approve: (id) => updateReimbursementStatus(id, { status: ReimbursementStatus.APPROVED }),
    reject: (id, reason) =>
      updateReimbursementStatus(id, {
        status: ReimbursementStatus.REJECTED,
        rejection_reason: reason,
      }),
    reason: { required: true, minLength: 1, maxLength: 500 },
    invalidate: [['reimbursements'], DASHBOARD_KEY],
    revert: (id) => revertReimbursementDecision(id),
  },
  timesheets: {
    approve: (id) => approveTimesheetEntry(id),
    reject: (id, reason) => rejectTimesheetEntry(id, reason || undefined),
    reason: { required: false, minLength: 0, maxLength: 500 },
    invalidate: [['timesheet-admin'], ['timesheet-calendar'], ['timesheet-dashboard']],
  },
  offers: {
    approve: (id) => approveOfferStep(id),
    reject: (id, reason) => rejectOfferStep(id, reason),
    reason: { required: true, minLength: 1, maxLength: 500 },
    invalidate: [['offer-pending-approvals'], ['offers']],
  },
};

export const getErrorMessage = (err: unknown, fallback = 'Something went wrong'): string => {
  const message = (err as { message?: unknown } | null)?.message;
  if (Array.isArray(message)) return message.join(', ');
  return typeof message === 'string' && message ? message : fallback;
};

export interface BulkResult {
  succeeded: string[];
  failed: { id: string; message: string }[];
}

/** Calls the single-item endpoint for every id; never throws. */
export const runForEach = async (
  ids: string[],
  action: (id: string) => Promise<unknown>,
): Promise<BulkResult> => {
  const results = await Promise.allSettled(ids.map((id) => action(id)));
  const result: BulkResult = { succeeded: [], failed: [] };
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') result.succeeded.push(ids[i]);
    else result.failed.push({ id: ids[i], message: getErrorMessage(r.reason) });
  });
  return result;
};

export const validateReason = (reason: string, rule: ReasonRule): string | null => {
  const trimmed = reason.trim();
  if (rule.required && !trimmed) return 'Please add a reason';
  if (trimmed && trimmed.length < rule.minLength)
    return `Reason must be at least ${rule.minLength} characters`;
  if (trimmed.length > rule.maxLength) return `Reason must be at most ${rule.maxLength} characters`;
  return null;
};

/** Approve (one or many) and reject for one queue, refreshing source modules afterwards. */
export const useApprovalActions = (tab: ApprovalTabKey) => {
  const queryClient = useQueryClient();
  const config = APPROVAL_ACTIONS[tab];

  const refresh = () =>
    Promise.all(config.invalidate.map((queryKey) => queryClient.invalidateQueries({ queryKey })));

  const approveMutation = useMutation({
    mutationFn: (ids: string[]) => runForEach(ids, config.approve),
    onSettled: refresh,
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      config.reject(id, reason.trim()),
    onSettled: refresh,
  });

  const revert = config.revert;
  const undoMutation = useMutation({
    mutationFn: (ids: string[]) =>
      revert ? runForEach(ids, revert) : Promise.resolve<BulkResult>({ succeeded: [], failed: [] }),
    onSettled: refresh,
  });

  return {
    approve: approveMutation.mutateAsync,
    reject: rejectMutation.mutateAsync,
    /** Undo is only offered for queues whose API supports it. */
    undo: revert ? undoMutation.mutateAsync : undefined,
    isApproving: approveMutation.isPending,
    isRejecting: rejectMutation.isPending,
    reasonRule: config.reason,
  };
};
