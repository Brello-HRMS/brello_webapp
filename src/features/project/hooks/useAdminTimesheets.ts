import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  approveTimesheetEntry,
  bulkApproveTimesheetEntries,
  bulkRejectTimesheetEntries,
  getAdminTimesheetEntries,
  rejectTimesheetEntry,
} from '../api/timesheet';
import { showToast } from '../../ToastFeature/ShowToast';

import type { QueryClient } from '@tanstack/react-query';
import type { GetAdminTimesheetsParams, TimesheetBulkReviewResult } from '../types/timesheetType';

export const useAdminTimesheetEntries = (params: GetAdminTimesheetsParams, enabled: boolean) => {
  return useQuery({
    queryKey: ['timesheet-admin', params],
    queryFn: () => getAdminTimesheetEntries(params),
    enabled,
    placeholderData: (prev) => prev,
  });
};

export const useApproveTimesheet = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => approveTimesheetEntry(id),
    onSuccess: () => {
      showToast('Timesheet entry approved', 'success');
      void queryClient.invalidateQueries({ queryKey: ['timesheet-admin'] });
      void queryClient.invalidateQueries({ queryKey: ['timesheet-calendar'] });
      void queryClient.invalidateQueries({ queryKey: ['timesheet-dashboard'] });
    },
    onError: (err: unknown) => {
      const msg =
        (err as { data?: { message?: string }; message?: string })?.data?.message ||
        (err as { message?: string })?.message ||
        'Failed to approve timesheet entry';
      showToast(msg, 'error');
    },
  });
};

export const useRejectTimesheet = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      rejectTimesheetEntry(id, reason),
    onSuccess: () => {
      showToast('Timesheet entry rejected', 'success');
      void queryClient.invalidateQueries({ queryKey: ['timesheet-admin'] });
      void queryClient.invalidateQueries({ queryKey: ['timesheet-calendar'] });
      void queryClient.invalidateQueries({ queryKey: ['timesheet-dashboard'] });
    },
    onError: (err: unknown) => {
      const msg =
        (err as { data?: { message?: string }; message?: string })?.data?.message ||
        (err as { message?: string })?.message ||
        'Failed to reject timesheet entry';
      showToast(msg, 'error');
    },
  });
};

const refreshTimesheets = (queryClient: QueryClient) => {
  void queryClient.invalidateQueries({ queryKey: ['timesheet-admin'] });
  void queryClient.invalidateQueries({ queryKey: ['timesheet-calendar'] });
  void queryClient.invalidateQueries({ queryKey: ['timesheet-dashboard'] });
};

const errorMessage = (err: unknown, fallback: string) =>
  (err as { data?: { message?: string }; message?: string })?.data?.message ||
  (err as { message?: string })?.message ||
  fallback;

/** One toast for a bulk result: all done, some done, or none. */
const toastBulkResult = (result: TimesheetBulkReviewResult) => {
  const verb = result.action === 'approve' ? 'Approved' : 'Rejected';
  const total = result.succeeded + result.failed;
  const noun = (n: number) => (n === 1 ? 'entry' : 'entries');
  if (result.failed === 0) {
    showToast(`${verb} ${result.succeeded} ${noun(result.succeeded)}`, 'success');
    return;
  }
  const firstError = result.results.find((r) => !r.success)?.error;
  showToast(
    `${verb} ${result.succeeded} of ${total}. ${result.failed} ${noun(result.failed)} could not be ${
      result.action === 'approve' ? 'approved' : 'rejected'
    }${firstError ? ` — ${firstError}` : '.'}`,
    result.succeeded > 0 ? 'warning' : 'error',
  );
};

/**
 * Approves many timesheet entries in one request. Shows one summary toast
 * (pass `{ silent: true }` to handle the result yourself) and refreshes the
 * timesheet lists.
 */
export const useBulkApproveTimesheets = ({ silent = false }: { silent?: boolean } = {}) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[]) => bulkApproveTimesheetEntries(ids),
    onSuccess: (result) => {
      refreshTimesheets(queryClient);
      if (!silent) toastBulkResult(result);
    },
    onError: (err: unknown) => {
      refreshTimesheets(queryClient);
      showToast(errorMessage(err, 'Failed to approve timesheet entries'), 'error');
    },
  });
};

/** Rejects many timesheet entries with one optional reason, in one request. */
export const useBulkRejectTimesheets = ({ silent = false }: { silent?: boolean } = {}) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ ids, reason }: { ids: string[]; reason?: string }) =>
      bulkRejectTimesheetEntries(ids, reason),
    onSuccess: (result) => {
      refreshTimesheets(queryClient);
      if (!silent) toastBulkResult(result);
    },
    onError: (err: unknown) => {
      refreshTimesheets(queryClient);
      showToast(errorMessage(err, 'Failed to reject timesheet entries'), 'error');
    },
  });
};
