export type PayrollFrequency = 'monthly';
export type ComponentType = 'earning' | 'deduction' | 'bonus';
export type ComponentCategory = 'fixed' | 'variable' | 'statutory';
export type CalculationType = 'fixed' | 'percentage' | 'residual';
export type PayoutType = 'last_working_day' | 'first_working_day' | 'custom';
export type PayoutDayShift = 'previous' | 'next';
export type AttendanceCutoffType = 'days_before_month_end' | 'fixed_date';
export type FinancialMonth =
  | 'jan'
  | 'feb'
  | 'mar'
  | 'apr'
  | 'may'
  | 'jun'
  | 'jul'
  | 'aug'
  | 'sep'
  | 'oct'
  | 'nov'
  | 'dec';

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  timestamp: string;
}

export interface SalaryComponent {
  id: string;
  name: string;
  component_type: ComponentType;
  category: ComponentCategory;
  calculation_type: CalculationType;
  calculate_from?: string | null;
  base_component?: { id: string; name: string } | null;
  value?: number | null;
  is_taxable: boolean;
  is_residual: boolean;
  is_default: boolean;
  is_editable: boolean;
  is_active: boolean;
  calculation_priority: number;
}

export interface SalaryTemplateComponent {
  component_id: string;
  override_config?: Record<string, unknown>;
  sort_order: number;
  component?: SalaryComponent;
}

export interface SalaryTemplate {
  id: string;
  name: string;
  description?: string;
  is_active: boolean;
  components: SalaryTemplateComponent[];
}

export interface PayrollCycleConfig {
  financial_start_month: FinancialMonth;
  payout_type: PayoutType;
  payout_date?: number | null;
  payout_day_shift?: PayoutDayShift | null;
  consider_holidays: boolean;
  attendance_cutoff_type: AttendanceCutoffType;
  attendance_cutoff_value: number;
}

export interface StatutoryPFConfig {
  employee_contribution: number;
  employer_contribution: number;
  minimum_salary_threshold: number;
  is_enabled: boolean;
  effective_from: string;
}

export interface AddComponentFormData {
  name: string;
  componentType: ComponentType;
  category: ComponentCategory;
  calculationType: CalculationType;
  value: number | string;
  calculateFrom?: string;
  taxable: boolean;
  status: boolean;
}

export interface CreateTemplateFormData {
  name: string;
  description: string;
  componentIds: string[];
  status: boolean;
}

// --- Employee Payroll ---

export interface EmployeeWithSalary {
  id: string;
  name: string;
  employee_code?: string | null;
  department?: string | null;
  annual_ctc?: number | null;
  monthly_ctc?: number | null;
  gross?: number | null;
  deductions?: number | null;
  take_home?: number | null;
}

export interface EmployeeListResponse {
  data: EmployeeWithSalary[];
  total: number;
  page: number;
  limit: number;
}

export interface EmployeeSalaryComponent {
  id?: string;
  component_name: string;
  component_type: ComponentType;
  value: number;
  calculation_type: CalculationType;
  calculate_from?: string | null;
  is_residual: boolean;
  calculation_priority: number;
}

export interface EmployeeSalaryStructure {
  employee: {
    name: string;
    employee_code?: string | null;
    department?: string | null;
  };
  ctc: number;
  version?: number | null;
  effective_from?: string;
  /** Template the salary was assigned from; null for older or ad-hoc salaries. */
  template_id?: string | null;
  template_name?: string | null;
  components: EmployeeSalaryComponent[];
}

export interface EmployeeSalaryInfo {
  id: string;
  version_number: number;
  ctc: number;
  effective_from: string;
  effective_to?: string | null;
  is_active: boolean;
  components: EmployeeSalaryComponent[];
}

export interface AssignSalaryPayload {
  user_id: string;
  template_id: string;
  ctc: number;
  effective_from: string;
  component_ids?: string[];
  overrides?: Record<string, number>;
}

export interface AssignSalaryFormData {
  templateId: string;
  ctc: number | string;
  effectiveFrom: string;
}

// --- Dry Run ---

export interface DryRunPayload {
  template_id: string;
  ctc: number;
  bonus?: number;
  loan_emi?: number;
  lwp_days?: number;
  other_deductions?: number;
  component_ids?: string[];
  overrides?: Record<string, number>;
}

export interface DryRunFormData {
  templateId: string;
  ctc: number | string;
  bonus?: number | string;
  loanEmi?: number | string;
  lwpDays?: number | string;
  otherDeductions?: number | string;
}

export interface DryRunLineItem {
  name: string;
  type: string;
  value: number;
  calculated_value: number;
}

export interface DryRunResult {
  earnings: DryRunLineItem[];
  deductions: DryRunLineItem[];
  gross: number;
  deductions_total: number;
  net: number;
  employer_contribution?: number;
  warnings?: string[];
  metadata: {
    template_name: string;
    simulated_at: string;
    currency: string;
    sample_period: string;
  };
}

// --- Payroll Runs, Adjustments, Disbursement & Payslips ---

export type PayrollRunStatus = 'draft' | 'processing' | 'completed' | 'locked';
export type PayrollItemStatus = 'pending' | 'processed' | 'error';
export type PayoutStatus = 'pending' | 'paid';
export type AdjustmentType = 'bonus' | 'deduction';
export type PropagationScope = 'selected_employees' | 'future_only';

export interface BulkAssignSalaryPayload {
  user_ids: string[];
  template_id: string;
  ctc: number;
  effective_from: string;
}

export interface UpdateEmployeeSalaryPayload {
  effective_from: string;
  components: { component_name: string; value: number }[];
}

export interface PropagationImpact {
  affected_templates: number;
  affected_employees: number;
}

export interface ApplyPropagationPayload {
  component_id: string;
  effective_from: string;
  scope: PropagationScope;
  employee_ids?: string[];
}

export interface PayrollRun {
  id: string;
  month: FinancialMonth;
  year: number;
  pay_period_from: string;
  pay_period_to: string;
  run_status: PayrollRunStatus;
  total_employees: number;
  total_working_days: number;
  total_gross: number;
  total_deductions: number;
  total_net: number;
  total_reimbursement: number;
  total_employer_contribution: number;
  processed_at?: string | null;
  locked_at?: string | null;
  is_disbursed: boolean;
  disbursed_at?: string | null;
  disbursement_reference?: string | null;
}

export interface PayrollRunItem {
  id: string;
  payroll_run_id: string;
  user_id: string;
  user?: {
    id: string;
    first_name?: string;
    last_name?: string;
    email?: string;
  } | null;
  total_working_days: number;
  present_days: number;
  paid_leave_days: number;
  lop_days: number;
  gross: number;
  deductions_total: number;
  reimbursement_total: number;
  bonus_total: number;
  net: number;
  employer_contribution: number;
  item_status: PayrollItemStatus;
  error_message?: string | null;
  payout_status: PayoutStatus;
  paid_at?: string | null;
  payslip_pdf_key?: string | null;
}

export interface PrepareRunSummary {
  run_id: string;
  total_employees: number;
  pending: number;
  errors: number;
  warnings: { user_id: string; message: string }[];
}

export interface RunValidationResult {
  run_id: string;
  can_process: boolean;
  counts: Record<PayrollItemStatus, number>;
  blocking: { item_id: string; user_id: string; error_message?: string | null }[];
  attendance: {
    finalized: boolean;
    pending_approval_count: number;
    pending_approval_employee_ids: string[];
  };
  corrections: {
    pending_count: number;
    pending_employee_ids: string[];
  };
}

export interface ProcessRunResult {
  run_id: string;
  /** True when the server is processing the run in the background. */
  queued?: boolean;
  /** Number of employees in the run. */
  total?: number;
  processed: number;
  errors: number;
  totals: {
    total_employees: number;
    total_gross: number;
    total_deductions: number;
    total_net: number;
    total_reimbursement: number;
    total_employer_contribution: number;
  };
}

/** Result of the one-step calculate: the process result plus the roster summary when the run was a draft. */
export interface CalculateRunResult extends ProcessRunResult {
  prepared: PrepareRunSummary | null;
}

/** Payout state of published runs: `pending` = published, not yet paid. */
export type PayrollPayoutStatus = 'pending' | 'paid';

export interface DisburseRunPayload {
  reference?: string;
  item_ids?: string[];
}

export interface DisburseRunResult {
  run_id: string;
  marked_paid: number;
  total_processed: number;
  is_disbursed: boolean;
}

export interface PayrollAdjustment {
  id: string;
  payroll_run_id: string;
  user_id: string;
  adjustment_type: AdjustmentType;
  amount: number;
  reason?: string | null;
  created_at?: string;
}

export interface CreateAdjustmentPayload {
  adjustment_type: AdjustmentType;
  amount: number;
  reason?: string;
}

export interface PayrollPayslip {
  period: { month: FinancialMonth; year: number };
  run_status: PayrollRunStatus;
  locked_at?: string | null;
  employee: { user_id: string; name: string };
  attendance: {
    total_working_days: number;
    present_days: number;
    paid_leave_days: number;
    lop_days: number;
    lop_deduction?: number;
    overtime_minutes?: number;
    overtime_pay?: number;
  };
  earnings: DryRunLineItem[];
  deductions: DryRunLineItem[];
  adjustments: { type: AdjustmentType | string; amount: number; reason?: string | null }[];
  summary: {
    gross: number;
    deductions_total: number;
    reimbursement_total: number;
    bonus_total: number;
    net: number;
    employer_contribution: number;
  };
  item_status: PayrollItemStatus;
}

export interface PayrollRunReport {
  period: { month: FinancialMonth; year: number };
  run_status: PayrollRunStatus;
  totals: {
    total_employees: number;
    total_gross: number;
    total_deductions: number;
    total_net: number;
    total_reimbursement: number;
    total_employer_contribution: number;
  };
  rows: {
    employee_id: string;
    employee_name: string;
    status: PayrollItemStatus;
    working_days: number;
    present_days: number;
    paid_leave_days: number;
    lop_days: number;
    gross: number;
    deductions: number;
    reimbursements: number;
    net: number;
    employer_contribution: number;
  }[];
}

export interface MyPayslipSummary {
  run_id: string;
  item_id: string;
  month?: FinancialMonth;
  year?: number;
  gross: number;
  deductions: number;
  net: number;
  payout_status?: PayoutStatus;
  paid_at?: string | null;
  locked_at?: string | null;
}
