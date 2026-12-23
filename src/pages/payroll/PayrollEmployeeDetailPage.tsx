import React from 'react';
import { useParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

import { ErrorState } from '../../components/common/ErrorState/ErrorState';
import { useSalaryEditor } from '../../features/payroll/hooks/useSalaryEditor';
import { getInitials } from '../../utils/stringUtils';
import { formatINR } from '../../utils/numberUtils';
import { useBreadcrumbLabel } from '../../hooks/useBreadcrumbLabel';

import { EmployeeProfileCard } from './components/EmployeeProfileCard';
import { SalaryBreakdown } from './components/SalaryBreakdown';
import { SalaryEditPanel } from './components/SalaryEditPanel';
import { SalaryEmptyState } from './components/SalaryEmptyState';
import styles from './PayrollEmployeeDetailPage.module.scss';

const PayrollEmployeeDetailPage: React.FC = () => {
  const { employeeId } = useParams<{ employeeId: string }>();
  const editor = useSalaryEditor(employeeId ?? null);
  useBreadcrumbLabel(employeeId, editor.salaryStructure?.employee?.name);

  if (editor.isLoading) {
    return (
      <div className={styles.loader}>
        <Loader2 className={styles.spin} size={32} />
      </div>
    );
  }

  if (editor.error && !editor.salaryStructure) {
    return (
      <ErrorState
        title="Couldn't load this employee's salary"
        onRetry={() => void editor.refetch()}
      />
    );
  }

  return (
    <div className={styles.page}>
      <EmployeeProfileCard
        emp={editor.salaryStructure?.employee}
        hasSalary={editor.hasSalary}
        salaryStructure={editor.salaryStructure}
        isEditing={editor.isEditing}
        onStartEdit={editor.startEdit}
        onCancelEdit={editor.cancelEdit}
        formatINR={formatINR}
        getInitials={getInitials}
      />

      {editor.isEditing && <SalaryEditPanel editor={editor} formatCurrency={formatINR} />}

      {!editor.hasSalary && !editor.isEditing && <SalaryEmptyState onAssign={editor.startEdit} />}

      <SalaryBreakdown editor={editor} formatCurrency={formatINR} />
    </div>
  );
};

export default PayrollEmployeeDetailPage;
