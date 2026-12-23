import { apiClient } from '../../../lib/axios';
import { envVars } from '../../../utils/envVars';

import type {
  TimesheetDashboardResponse,
  TimesheetProjectsResponse,
  TimesheetCalendarResponse,
  CreateTimesheetParams,
  TimesheetMutationResponse,
  UpdateTimesheetParams,
  GetAdminTimesheetsParams,
  AdminTimesheetListResponse,
  TimesheetBulkReviewResult,
} from '../types/timesheetType';

export const getTimesheetDashboard = async (): Promise<TimesheetDashboardResponse> => {
  return apiClient.get(`${envVars.BRELLO_BASE_API}/timesheet/dashboard`);
};

export const getTimesheetProjects = async (): Promise<TimesheetProjectsResponse> => {
  return apiClient.get(`${envVars.BRELLO_BASE_API}/timesheet/projects`);
};

export const getTimesheetCalendar = async (
  year: number,
  month: number,
): Promise<TimesheetCalendarResponse> => {
  return apiClient.get(`${envVars.BRELLO_BASE_API}/timesheet/calendar`, {
    params: { year, month },
  });
};

export const createTimesheet = async (
  data: CreateTimesheetParams,
): Promise<TimesheetMutationResponse> => {
  return apiClient.post(`${envVars.BRELLO_BASE_API}/timesheet`, data);
};

export const updateTimesheet = async (
  id: string,
  data: UpdateTimesheetParams,
): Promise<{ success: boolean }> => {
  return apiClient.patch(`${envVars.BRELLO_BASE_API}/timesheet/${id}`, data);
};

export const deleteTimesheet = async (id: string): Promise<{ success: boolean }> => {
  return apiClient.delete(`${envVars.BRELLO_BASE_API}/timesheet/${id}`);
};

export const submitTimesheetEntries = async (data: {
  ids?: string[];
  from_date?: string;
  to_date?: string;
}): Promise<{
  success?: boolean;
  data?: { submitted_count: number; ids: string[]; submission_status: string };
  submitted_count?: number;
  ids?: string[];
  submission_status?: string;
}> => {
  return apiClient.post(`${envVars.BRELLO_BASE_API}/timesheet/submit`, data);
};

export const getAdminTimesheetEntries = async (
  params?: GetAdminTimesheetsParams,
): Promise<AdminTimesheetListResponse> => {
  return apiClient.get(`${envVars.BRELLO_BASE_API}/timesheet/admin/entries`, { params });
};

export const approveTimesheetEntry = async (
  id: string,
): Promise<{ success: boolean; submission_status: string }> => {
  return apiClient.post(`${envVars.BRELLO_BASE_API}/timesheet/${id}/approve`);
};

export const rejectTimesheetEntry = async (
  id: string,
  reason?: string,
): Promise<{ success: boolean; submission_status: string }> => {
  return apiClient.post(`${envVars.BRELLO_BASE_API}/timesheet/${id}/reject`, { reason });
};

/** The axios interceptor wraps bodies as `{ success, data }`; accept either shape. */
const unwrapBulk = (res: unknown): TimesheetBulkReviewResult => {
  const r = res as { data?: TimesheetBulkReviewResult } & Partial<TimesheetBulkReviewResult>;
  return (r?.data ?? r) as TimesheetBulkReviewResult;
};

/** Approves many entries in one request; each id gets its own result. */
export const bulkApproveTimesheetEntries = async (
  ids: string[],
): Promise<TimesheetBulkReviewResult> =>
  unwrapBulk(await apiClient.post(`${envVars.BRELLO_BASE_API}/timesheet/bulk-approve`, { ids }));

/** Rejects many entries with one optional reason; each id gets its own result. */
export const bulkRejectTimesheetEntries = async (
  ids: string[],
  reason?: string,
): Promise<TimesheetBulkReviewResult> =>
  unwrapBulk(
    await apiClient.post(`${envVars.BRELLO_BASE_API}/timesheet/bulk-reject`, { ids, reason }),
  );
