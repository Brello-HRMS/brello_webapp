import React from 'react';
import { TrendingDown, TrendingUp } from 'lucide-react';

import styles from '../PayrollEmployeeDetailPage.module.scss';

import { ComponentGrid } from './ComponentGrid';

import type { SalaryEditor } from '../../../features/payroll/hooks/useSalaryEditor';

interface SalaryBreakdownProps {
  editor: SalaryEditor;
  formatCurrency: (val: number) => string;
}

/** Earnings and deductions cards for the current or previewed salary. */
export const SalaryBreakdown: React.FC<SalaryBreakdownProps> = ({ editor, formatCurrency }) => {
  if (!(editor.hasSalary || editor.previewComponents)) return null;

  return (
    <>
      {editor.earnings.length > 0 && (
        <div className={styles.sectionCard}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionIconEarnings}>
              <TrendingUp size={16} />
            </div>
            <h3 className={styles.sectionTitle}>Earnings</h3>
          </div>
          <ComponentGrid
            components={editor.displayEarnings}
            isEditing={editor.isEditing}
            overrides={editor.overrides}
            onOverrideChange={editor.setOverride}
            formatCurrency={formatCurrency}
          />
        </div>
      )}

      {editor.deductions.length > 0 && (
        <div className={styles.sectionCard}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionIconDeductions}>
              <TrendingDown size={16} />
            </div>
            <h3 className={styles.sectionTitle}>Deductions</h3>
          </div>
          <ComponentGrid
            components={editor.deductions}
            isEditing={editor.isEditing}
            overrides={editor.overrides}
            onOverrideChange={editor.setOverride}
            formatCurrency={formatCurrency}
          />
        </div>
      )}
    </>
  );
};
