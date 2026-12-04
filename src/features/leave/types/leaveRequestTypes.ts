export type LeaveRequestStatus =
  | 'DRAFT'
  | 'PENDING'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'CANCELLED';

export type HalfDaySlot = 'FIRST_HALF' | 'SECOND_HALF';

export interface LeaveRequest {
  id: string;
  employee_id?: string;
  leave_type_id?: string;
  leave_type_name?: string;
  from_date: string; // YYYY-MM-DD
  to_date: string; // YYYY-MM-DD
  total_days: number;
  reason: string;
  manager_note?: string | null;
  status: LeaveRequestStatus;
  is_half_day?: boolean;
  half_day_slot?: HalfDaySlot | null;
  created_at?: string;
}

export interface CreateLeaveRequestPayload {
  leave_type_id: string;
  from_date: string; // YYYY-MM-DD
  to_date: string; // YYYY-MM-DD
  reason: string;
  is_half_day?: boolean;
  half_day_slot?: HalfDaySlot;
  submit?: boolean;
}

export type ValidateLeaveRequestPayload = Omit<CreateLeaveRequestPayload, 'reason' | 'submit'> & {
  reason?: string;
};

export interface ValidateLeaveRequestResponse {
  success?: boolean;
  data?: {
    is_valid: boolean;
    computed_days_breakdown?: {
      calendar_days: number;
      weekends: number;
      holidays: number;
      sandwich_days_added: number;
      billable_days: number;
    };
    balance_before?: number | null;
    balance_after?: number | null;
    warnings?: string[];
    errors?: Array<string | { code?: string; message?: string }>;
  };
}

export interface LeaveRequestResponse {
  success: boolean;
  data: LeaveRequest;
}

export interface LeaveRequestListResponse {
  success: boolean;
  data: LeaveRequest[];
  pagination: {
    page: number;
    limit: number;
    total: number;
  };
}
