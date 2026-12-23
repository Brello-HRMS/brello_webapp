import React from 'react';

import { PAYROLL_STATUS_LABEL, type PayrollDisplayStatus } from '../../utils/payrollStatus';

import styles from './PayrollStatusBadge.module.scss';

interface PayrollStatusBadgeProps {
  status: PayrollDisplayStatus;
  className?: string;
}

/** Badge for the shared payroll status vocabulary (Draft → Calculated → Published → Paid). */
export const PayrollStatusBadge: React.FC<PayrollStatusBadgeProps> = ({ status, className }) => (
  <span className={[styles.badge, styles[status], className].filter(Boolean).join(' ')}>
    {PAYROLL_STATUS_LABEL[status]}
  </span>
);
