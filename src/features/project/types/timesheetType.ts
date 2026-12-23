export interface TimesheetProject {
  project_id: string;
  project_name: string;
}

export interface TimesheetDashboardData {
  project_count: number;
  hours_this_week: string;
  hours_this_month: string;
  assigned_projects: TimesheetProject[];
}

export interface TimesheetDashboardResponse {
  success: boolean;
  data: TimesheetDashboardData;
  timestamp: string;
}

export interface TimesheetProjectsResponse {
  success: boolean;
  data: TimesheetProject[];
  timestamp: string;
}

export interface TimesheetCalendarEntry {
  id: string;
  project_id: string;
  project_name: string;
  /** Null for an hours-only entry */
  start_time: string | null;
  end_time: string | null;
  worked_minutes: number;
  worked_hours: string;
  task_description: string;
  note: string | null;
  submission_status: string;
}

export interface TimesheetCalendarGrouped {
  date: string;
  entries: TimesheetCalendarEntry[];
}

export interface TimesheetCalendarData {
  year: number;
  month: number;
  calendar: TimesheetCalendarGrouped[];
}

export interface TimesheetCalendarResponse {
  success: boolean;
  data: TimesheetCalendarData;
  timestamp: string;
}

/** Send start_time + end_time, or hours on its own for an hours-only entry. */
export interface CreateTimesheetParams {
  project_id: string;
  entry_date: string;
  start_time?: string;
  end_time?: string;
  /** Duration in hours, e.g. 2.5 */
  hours?: number;
  task_description: string;
  note?: string;
}

export interface UpdateTimesheetParams {
  project_id?: string;
  entry_date?: string;
  start_time?: string;
  end_time?: string;
  /** Sent without times, makes the entry hours-only */
  hours?: number;
  task_description?: string;
  note?: string | null;
}

export interface TimesheetMutationResponse {
  success: boolean;
  data: {
    timesheet_id: string;
    submission_status: string;
    worked_minutes: number;
    worked_hours: number;
  };
  timestamp: string;
}

export interface AdminTimesheetEntry {
  id: string;
  user_id: string;
  employee_name: string;
  project_id: string;
  project_name: string;
  entry_date: string;
  /** Null for an hours-only entry */
  start_time: string | null;
  end_time: string | null;
  worked_minutes: number;
  worked_hours: string;
  task_description: string;
  note: string | null;
  submission_status: string;
}

export interface GetAdminTimesheetsParams {
  status?: string;
  user_id?: string;
  project_id?: string;
  from_date?: string;
  to_date?: string;
  page?: number;
  limit?: number;
}

export interface AdminTimesheetListResponse {
  success: boolean;
  data: {
    items: AdminTimesheetEntry[];
    pagination: { page: number; limit: number; total: number };
  };
  timestamp: string;
}

export interface TimesheetBulkReviewResult {
  action: 'approve' | 'reject';
  succeeded: number;
  failed: number;
  results: Array<{
    id: string;
    success: boolean;
    submission_status?: string;
    error?: string;
  }>;
}
