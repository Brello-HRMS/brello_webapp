import React from 'react';

import { Button } from '../../../components/common/Button/Button';
import styles from '../PayrollEmployeeDetailPage.module.scss';

interface SalaryEmptyStateProps {
  onAssign: () => void;
}

export const SalaryEmptyState: React.FC<SalaryEmptyStateProps> = ({ onAssign }) => {
  return (
    <div className={styles.sectionCard}>
      <div className={styles.emptyState}>
        <p className={styles.emptyTitle}>No salary assigned yet</p>
        <p className={styles.emptySubtitle}>
          Pick a salary template and enter the annual CTC to see the breakdown.
        </p>
        <Button onClick={onAssign}>Assign salary</Button>
      </div>
    </div>
  );
};
