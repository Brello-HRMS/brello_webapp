// import apiClient from '../../../utils/apiClient';
// import { envVars } from '../../../config/env';

import { apiClient } from '../../../lib/axios';
import { envVars } from '../../../utils/envVars';

import type {
  DailyPreviewResponse,
  DailyPreviewParams,
  AttendanceCheckInPayload,
  AttendanceCheckOutPayload,
  AttendanceManualEntryPayload,
  AttendanceUpdatePayload,
} from '../types';

export const getDailyPreview = async (
  params?: DailyPreviewParams,
): Promise<DailyPreviewResponse> => {
  const queryParams = new URLSearchParams();
  if (params?.date) queryParams.append('date', params.date);
  if (params?.page) queryParams.append('page', params.page.toString());
  if (params?.limit) queryParams.append('limit', params.limit.toString());
  if (params?.search) queryParams.append('search', params.search);
  if (params?.attendance_status) queryParams.append('attendance_status', params.attendance_status);

  const queryString = queryParams.toString();
  const url = `${envVars.BRELLO_BASE_API}/attendance/admin/daily-preview${
    queryString ? `?${queryString}` : ''
  }`;

  return apiClient.get(url);
};

export const checkIn = async (payload: AttendanceCheckInPayload) => {
  return apiClient.post(`${envVars.BRELLO_BASE_API}/attendance/check-in`, payload);
};

export const checkOut = async (payload: AttendanceCheckOutPayload) => {
  return apiClient.post(`${envVars.BRELLO_BASE_API}/attendance/check-out`, payload);
};

export const manualEntry = async (payload: AttendanceManualEntryPayload) => {
  return apiClient.post(`${envVars.BRELLO_BASE_API}/attendance/admin/manual-entry`, payload);
};

/** Admin edit of one attendance record (times, mode, notes). */
export const updateAttendanceRecord = async (
  attendanceId: string,
  payload: AttendanceUpdatePayload,
) => {
  return apiClient.put(`${envVars.BRELLO_BASE_API}/attendance/admin/${attendanceId}`, payload);
};

/** Admin delete of one attendance record. */
export const deleteAttendanceRecord = async (attendanceId: string) => {
  return apiClient.delete(`${envVars.BRELLO_BASE_API}/attendance/admin/${attendanceId}`);
};

// --- Attendance policy: remove people from a policy ---

/** Removes departments from a policy; their employees fall back to the default policy. */
export const unassignRuleFromDepartments = (ruleId: string, department_ids: string[]) =>
  apiClient.post(`${envVars.BRELLO_BASE_API}/attendance/rules/${ruleId}/unassign/departments`, {
    department_ids,
  });

/** Removes employees from a policy; they fall back to their department's or the default policy. */
export const unassignRuleFromEmployees = (ruleId: string, employee_ids: string[]) =>
  apiClient.post(`${envVars.BRELLO_BASE_API}/attendance/rules/${ruleId}/unassign/employees`, {
    employee_ids,
  });

// --- Employee "Fix this day" corrections (any past day) ---

export type DayCorrectionType = 'MISSED_CHECK_IN' | 'MISSED_CHECK_OUT' | 'WRONG_TIME' | 'ABSENT';

export interface DayCorrectionPayload {
  correction_type: DayCorrectionType;
  /** YYYY-MM-DD */
  date: string;
  /** ISO 8601 */
  requested_check_in_at?: string;
  /** ISO 8601 */
  requested_check_out_at?: string;
  employee_reason: string;
}

export const submitDayCorrection = async (payload: DayCorrectionPayload) => {
  const res = (await apiClient.post(
    `${envVars.BRELLO_BASE_API}/attendance/me/correction-requests`,
    payload,
  )) as { data: unknown };
  return res.data;
};
