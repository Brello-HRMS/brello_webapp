import React, { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

import { Input } from '../../../../components/ui/Input/Input';
import { Select } from '../../../../components/common/Select/Select';
import { ToggleButton } from '../../../../components/common/ToggleButton/ToggleButton';
import { MONTH_OPTIONS } from '../../utils/payrollStatus';
import { DEFAULT_PAYROLL_CYCLE } from '../../data/payrollDefaults';

import styles from './PayrollCycleSetup.module.scss';

import type {
  PayrollCycleConfig,
  FinancialMonth,
  PayoutType,
  PayoutDayShift,
  AttendanceCutoffType,
} from '../../types/payrollConfigTypes';

const PAYOUT_TYPE_OPTIONS = [
  { value: 'last_working_day', label: 'Last working day of the month' },
  { value: 'first_working_day', label: 'First working day of the month' },
  { value: 'custom', label: 'A fixed date' },
];

const PAYOUT_DAY_SHIFT_OPTIONS = [
  { value: 'previous', label: 'The working day before' },
  { value: 'next', label: 'The working day after' },
];

const ATTENDANCE_CUTOFF_TYPE_OPTIONS = [
  { value: 'days_before_month_end', label: 'A number of days before month end' },
  { value: 'fixed_date', label: 'A fixed date each month' },
];

interface PayrollCycleSetupProps {
  config: PayrollCycleConfig | null;
  onChange: (updated: PayrollCycleConfig) => void;
}

/** When employees are paid; the rarely changed rules sit under "Advanced". */
export const PayrollCycleSetup: React.FC<PayrollCycleSetupProps> = ({ config, onChange }) => {
  const currentConfig = config || DEFAULT_PAYROLL_CYCLE;
  const [showAdvanced, setShowAdvanced] = useState(false);

  const handleChange = <K extends keyof PayrollCycleConfig>(
    key: K,
    value: PayrollCycleConfig[K],
  ) => {
    onChange({ ...currentConfig, [key]: value });
  };

  const isCustomPayout = currentConfig.payout_type === 'custom';
  const isDaysBefore = currentConfig.attendance_cutoff_type === 'days_before_month_end';

  return (
    <div className={styles.container}>
      <div className={styles.row2}>
        <Select
          label="Pay employees on"
          required
          options={PAYOUT_TYPE_OPTIONS}
          value={currentConfig.payout_type}
          onChange={(val) => {
            const next = val as PayoutType;
            onChange({
              ...currentConfig,
              payout_type: next,
              payout_date: next !== 'custom' ? null : (currentConfig.payout_date ?? 1),
              payout_day_shift:
                next !== 'custom' ? null : (currentConfig.payout_day_shift ?? 'previous'),
            });
          }}
        />
        {isCustomPayout && (
          <Input
            label="Day of the month (1–31)*"
            type="number"
            min={1}
            max={31}
            value={currentConfig.payout_date ?? ''}
            onChange={(e) => handleChange('payout_date', Number(e.target.value))}
          />
        )}
      </div>

      {isCustomPayout && (
        <div className={styles.row2}>
          <Select
            label="If that day is a holiday, pay on"
            options={PAYOUT_DAY_SHIFT_OPTIONS}
            value={currentConfig.payout_day_shift ?? ''}
            onChange={(val) => handleChange('payout_day_shift', val as PayoutDayShift)}
          />
        </div>
      )}

      <button
        type="button"
        className={styles.advancedToggle}
        aria-expanded={showAdvanced}
        onClick={() => setShowAdvanced((v) => !v)}
      >
        {showAdvanced ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        Advanced
        {!showAdvanced && (
          <span className={styles.advancedSummary}>
            Financial year starts in{' '}
            {MONTH_OPTIONS.find((m) => m.value === currentConfig.financial_start_month)?.label} ·
            attendance cut-off{' '}
            {isDaysBefore
              ? `${currentConfig.attendance_cutoff_value} days before month end`
              : `on day ${currentConfig.attendance_cutoff_value}`}
          </span>
        )}
      </button>

      {showAdvanced && (
        <div className={styles.advanced}>
          <div className={styles.row3}>
            <Select
              label="Financial year starts in"
              required
              options={MONTH_OPTIONS}
              value={currentConfig.financial_start_month}
              onChange={(val) => handleChange('financial_start_month', val as FinancialMonth)}
            />
            <Select
              label="Attendance is counted up to"
              required
              options={ATTENDANCE_CUTOFF_TYPE_OPTIONS}
              value={currentConfig.attendance_cutoff_type}
              onChange={(val) =>
                handleChange('attendance_cutoff_type', val as AttendanceCutoffType)
              }
            />
            <Input
              label={isDaysBefore ? 'Days before month end*' : 'Day of the month*'}
              type="number"
              min={isDaysBefore ? 0 : 1}
              value={currentConfig.attendance_cutoff_value || 0}
              onChange={(e) => handleChange('attendance_cutoff_value', Number(e.target.value))}
            />
          </div>

          <div className={styles.toggleRow}>
            <ToggleButton
              checked={currentConfig.consider_holidays}
              onChange={(checked) => handleChange('consider_holidays', checked)}
            />
            <span className={styles.toggleLabel}>
              Skip public holidays when working out the pay day
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
