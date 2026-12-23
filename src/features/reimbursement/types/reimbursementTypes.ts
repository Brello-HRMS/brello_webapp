export enum ReimbursementStatus {
  PENDING = 'Pending',
  APPROVED = 'Approved',
  REJECTED = 'Rejected',
}

/** Optional expense category on a claim (server enum). */
export enum ReimbursementCategory {
  TRAVEL = 'TRAVEL',
  FOOD = 'FOOD',
  ACCOMMODATION = 'ACCOMMODATION',
  OFFICE_SUPPLIES = 'OFFICE_SUPPLIES',
  INTERNET_PHONE = 'INTERNET_PHONE',
  OTHER = 'OTHER',
}

export const REIMBURSEMENT_CATEGORY_LABELS: Record<ReimbursementCategory, string> = {
  [ReimbursementCategory.TRAVEL]: 'Travel',
  [ReimbursementCategory.FOOD]: 'Food',
  [ReimbursementCategory.ACCOMMODATION]: 'Accommodation',
  [ReimbursementCategory.OFFICE_SUPPLIES]: 'Office supplies',
  [ReimbursementCategory.INTERNET_PHONE]: 'Internet & phone',
  [ReimbursementCategory.OTHER]: 'Other',
};

/** Title suggested when a category is picked and the title is still empty. */
export const REIMBURSEMENT_CATEGORY_TITLES: Record<ReimbursementCategory, string> = {
  [ReimbursementCategory.TRAVEL]: 'Travel expense',
  [ReimbursementCategory.FOOD]: 'Meal expense',
  [ReimbursementCategory.ACCOMMODATION]: 'Hotel stay',
  [ReimbursementCategory.OFFICE_SUPPLIES]: 'Office supplies',
  [ReimbursementCategory.INTERNET_PHONE]: 'Internet & phone bill',
  [ReimbursementCategory.OTHER]: '',
};

export interface ReimbursementAttachment {
  id: string;
  reimbursement_id: string;
  document_id: string;
  original_name?: string;
  url?: string;
  created_at: string;
}

export interface ReimbursementEmployee {
  id: string;
  name: string;
  employee_code: string | null;
}

export interface Reimbursement {
  id: string;
  employee_id: string;
  employee?: ReimbursementEmployee;
  title: string;
  expense_description: string | null;
  category?: ReimbursementCategory | null;
  expense_date: string;
  amount: number;
  currency: string;
  reimb_status: ReimbursementStatus;
  rejection_reason: string | null;
  approved_by: string | null;
  approved_at: string | null;
  /** Who approved/rejected and when (newer servers). */
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  is_paid: boolean;
  paid_at: string | null;
  version: number;
  created_at: string;
  updated_at: string;
  attachments: ReimbursementAttachment[];
}

export type ReimbursementStatusString = `${ReimbursementStatus}`;

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
}

export interface PaginatedReimbursements {
  items: Reimbursement[];
  pagination: PaginationMeta;
}

export interface CreateReimbursementPayload {
  title: string;
  expense_description?: string;
  category?: ReimbursementCategory;
  expense_date: string;
  amount: number;
  document_ids: string[];
}

export interface UpdateReimbursementPayload {
  title?: string;
  expense_description?: string;
  category?: ReimbursementCategory | null;
  expense_date?: string;
  amount?: number;
  add_document_ids?: string[];
  remove_document_ids?: string[];
  version: number;
}

export interface AdminUpdateStatusPayload {
  status: ReimbursementStatus.APPROVED | ReimbursementStatus.REJECTED;
  rejection_reason?: string;
}

export interface EmployeeReimbursementQuery {
  status?: ReimbursementStatusString;
  category?: ReimbursementCategory;
  is_paid?: boolean;
  from_date?: string;
  to_date?: string;
  sort?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface AdminReimbursementQuery extends EmployeeReimbursementQuery {
  employee_id?: string;
  /** Claim title, employee name or employee code — searched across all pages. */
  search?: string;
}

export interface AddReimbursementFormData {
  title: string;
  category?: string;
  expense_description: string;
  expense_date: string;
  amount: string;
}

export interface EditStatusFormData {
  status: 'Approved' | 'Rejected' | 'Pending';
  rejection_reason: string;
  is_paid: boolean;
}
