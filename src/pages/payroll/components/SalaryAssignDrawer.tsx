import React from 'react';
import { Loader2 } from 'lucide-react';

import { Button } from '../../../components/common/Button/Button';
import { Dialog } from '../../../components/common/Dialog/Dialog';
import { useSalaryEditor } from '../../../features/payroll/hooks/useSalaryEditor';
import { formatINR } from '../../../utils/numberUtils';
import styles from '../PayrollEmployeeDetailPage.module.scss';

import { SalaryBreakdown } from './SalaryBreakdown';
import { SalaryEditPanel } from './SalaryEditPanel';

interface SalaryAssignDrawerProps {
  employeeId: string | null;
  employeeName?: string;
  onClose: () => void;
  /** Called after the salary is saved, e.g. to recalculate the employee in a run. */
  onSaved?: () => void;
}

/** Side drawer to assign or update one employee's salary without leaving the page. */
export const SalaryAssignDrawer: React.FC<SalaryAssignDrawerProps> = ({
  employeeId,
  employeeName,
  onClose,
  onSaved,
}) => (
  <Dialog
    title={employeeName ? `Salary — ${employeeName}` : 'Salary'}
    open={!!employeeId}
    onClose={onClose}
    position="right"
    maxWidth="560px"
  >
    {employeeId && (
      <DrawerBody
        key={employeeId}
        employeeId={employeeId}
        onClose={onClose}
        onSaved={() => {
          onSaved?.();
          onClose();
        }}
      />
    )}
  </Dialog>
);

const DrawerBody: React.FC<{ employeeId: string; onClose: () => void; onSaved: () => void }> = ({
  employeeId,
  onClose,
  onSaved,
}) => {
  const editor = useSalaryEditor(employeeId, { onSaved, startEditing: true });

  if (editor.isLoading) {
    return (
      <div className={styles.loader}>
        <Loader2 className={styles.spin} size={28} />
      </div>
    );
  }

  return (
    <div className={styles.drawerBody}>
      <SalaryEditPanel editor={editor} formatCurrency={formatINR} hideActions compact />
      <SalaryBreakdown editor={editor} formatCurrency={formatINR} />
      <div className={styles.saveRow}>
        <Button variant="outline" onClick={onClose} disabled={editor.isSaving}>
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
    </div>
  );
};
