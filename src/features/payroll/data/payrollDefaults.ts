import type { PayrollCycleConfig, StatutoryPFConfig } from '../types/payrollConfigTypes';

/** Pay schedule used until the organisation saves its own. */
export const DEFAULT_PAYROLL_CYCLE: PayrollCycleConfig = {
  financial_start_month: 'apr',
  payout_type: 'last_working_day',
  payout_date: null,
  payout_day_shift: null,
  consider_holidays: true,
  attendance_cutoff_type: 'days_before_month_end',
  attendance_cutoff_value: 4,
};

/** Statutory PF defaults: 12% each on wages up to ₹15,000. */
export const DEFAULT_PF_CONFIG: StatutoryPFConfig = {
  employee_contribution: 12,
  employer_contribution: 12,
  minimum_salary_threshold: 15000,
  is_enabled: true,
  effective_from: new Date().toISOString().split('T')[0],
};
