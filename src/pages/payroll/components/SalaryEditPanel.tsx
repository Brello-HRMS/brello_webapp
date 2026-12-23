import React from 'react';
import { Loader2 } from 'lucide-react';

import { Button } from '../../../components/common/Button/Button';
import { Input } from '../../../components/ui/Input/Input';
import { DatePicker } from '../../../components/ui/DatePicker/DatePicker';
import { Select } from '../../../components/common/Select/Select';
import styles from '../PayrollEmployeeDetailPage.module.scss';

import { SalaryInfoBanner } from './SalaryInfoBanner';

import type { SalaryEditor } from '../../../features/payroll/hooks/useSalaryEditor';

interface SalaryEditPanelProps {
  editor: SalaryEditor;
  formatCurrency: (val: number) => string;
  /** Hide the Save/Cancel row when the host (e.g. a drawer) renders its own footer. */
  hideActions?: boolean;
  /** Stack fields in one column (for narrow containers such as a drawer). */
  compact?: boolean;
}

/**
 * Template + annual CTC + start date. The breakdown previews automatically;
 * the template decides which components are included.
 */
export const SalaryEditPanel: React.FC<SalaryEditPanelProps> = ({
  editor,
  formatCurrency,
  hideActions = false,
  compact = false,
}) => {
  const templateOptions = editor.templates
    .filter((t) => t.is_active || t.id === editor.templateId)
    .map((t) => ({ value: t.id, label: t.name }));

  return (
    <div className={`${styles.editPanel} ${compact ? styles.editPanelCompact : ''}`}>
      <div className={styles.editPanelTitle}>
        {editor.hasSalary ? 'Update salary' : 'Assign salary'}
        {editor.isPreviewing && (
          <span className={styles.previewing}>
            <Loader2 size={14} className={styles.spin} /> Updating breakdown…
          </span>
        )}
      </div>
      <div className={styles.editPanelRow}>
        <Select
          label="Salary template"
          required
          placeholder="Select template"
          options={templateOptions}
          value={editor.templateId}
          onChange={(v) => editor.changeTemplate(v as string)}
        />
        <Input
          label="Annual CTC (₹)*"
          type="number"
          min={0}
          placeholder="e.g. 600000"
          value={editor.ctc}
          onChange={(e) => editor.changeCtc(e.target.value)}
        />
        <DatePicker
          label="Effective from*"
          required
          value={editor.effectiveFrom}
          onChange={editor.setEffectiveFrom}
        />
      </div>

      {!hideActions && (
        <div className={styles.saveRow}>
          <Button variant="outline" onClick={editor.cancelEdit} disabled={editor.isSaving}>
            Cancel
          </Button>
          <Button
            onClick={() => void editor.save()}
            isLoading={editor.isSaving}
            disabled={!editor.previewComponents || editor.isExceedingCtc}
          >
            Save salary
          </Button>
        </div>
      )}

      <SalaryInfoBanner
        isExceedingCtc={editor.isExceedingCtc}
        hasAutoAdjustedResidual={editor.hasAutoAdjustedResidual}
        totalEarnings={editor.totalEarnings}
        ctc={editor.ctc}
        formatCurrency={formatCurrency}
      />
    </div>
  );
};
