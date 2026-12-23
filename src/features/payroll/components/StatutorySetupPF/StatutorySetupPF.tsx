import React, { useState } from 'react';

import { Button } from '../../../../components/common/Button/Button';
import { Input } from '../../../../components/ui/Input/Input';
import { DatePicker } from '../../../../components/ui/DatePicker/DatePicker';
import { ToggleButton } from '../../../../components/common/ToggleButton/ToggleButton';
import { formatINR } from '../../../../utils/numberUtils';
import { DEFAULT_PF_CONFIG } from '../../data/payrollDefaults';

import styles from './StatutorySetupPF.module.scss';

import type { StatutoryPFConfig } from '../../types/payrollConfigTypes';

interface StatutorySetupPFProps {
  config: StatutoryPFConfig | null;
  onChange: (updated: StatutoryPFConfig) => void;
}

/** PF on/off first; the statutory rates only when the admin chooses to customise them. */
export const StatutorySetupPF: React.FC<StatutorySetupPFProps> = ({ config, onChange }) => {
  const currentConfig = config || DEFAULT_PF_CONFIG;
  const [isCustomising, setIsCustomising] = useState(false);

  const handleChange = <K extends keyof StatutoryPFConfig>(key: K, value: StatutoryPFConfig[K]) => {
    onChange({ ...currentConfig, [key]: value });
  };

  return (
    <div className={styles.container}>
      <div className={styles.toggleRow}>
        <ToggleButton
          checked={currentConfig.is_enabled}
          onChange={(checked) => handleChange('is_enabled', checked)}
        />
        <div>
          <span className={styles.toggleLabel}>Deduct provident fund (PF)</span>
          <p className={styles.hint}>
            PF is worked out on basic salary. Changes apply from the date you choose; salaries
            already assigned are not changed.
          </p>
        </div>
      </div>

      {currentConfig.is_enabled && !isCustomising && (
        <div className={styles.summary}>
          <span>
            Employee {currentConfig.employee_contribution}% · employer{' '}
            {currentConfig.employer_contribution}% · on wages up to{' '}
            {formatINR(currentConfig.minimum_salary_threshold)}
          </span>
          <Button size="sm" variant="outline" onClick={() => setIsCustomising(true)}>
            Customise
          </Button>
        </div>
      )}

      {currentConfig.is_enabled && isCustomising && (
        <>
          <div className={styles.row3}>
            <Input
              label="Employee contribution (%)*"
              type="number"
              value={currentConfig.employee_contribution || 0}
              onChange={(e) => handleChange('employee_contribution', Number(e.target.value))}
            />
            <Input
              label="Employer contribution (%)*"
              type="number"
              value={currentConfig.employer_contribution || 0}
              onChange={(e) => handleChange('employer_contribution', Number(e.target.value))}
            />
            <Input
              label="PF wage ceiling (₹)*"
              type="number"
              value={currentConfig.minimum_salary_threshold || 0}
              onChange={(e) => handleChange('minimum_salary_threshold', Number(e.target.value))}
            />
          </div>
          <div className={styles.row1half}>
            <DatePicker
              label="Effective from*"
              required
              value={currentConfig.effective_from || ''}
              onChange={(val) => handleChange('effective_from', val)}
            />
          </div>
          <p className={styles.hint}>
            Standard rates are 12% each on wages up to ₹15,000. The employer share is split into EPF
            (3.67%) and EPS (8.33%).
          </p>
        </>
      )}
    </div>
  );
};
