import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  approveTimesheetEntry,
  getAdminTimesheetEntries,
  rejectTimesheetEntry,
} from '../api/timesheet';
import { showToast } from '../../ToastFeature/ShowToast';

import type { GetAdminTimesheetsParams } from '../types/timesheetType';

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
