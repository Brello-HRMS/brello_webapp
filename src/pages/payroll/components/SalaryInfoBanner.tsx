import React from 'react';
import { TrendingDown, Info } from 'lucide-react';

import styles from '../PayrollEmployeeDetailPage.module.scss';

interface SalaryInfoBannerProps {
  isExceedingCtc: boolean;
  hasAutoAdjustedResidual: boolean;
  totalEarnings: number;
  ctc: string | number;
  formatCurrency: (value: number) => string;
}

export const SalaryInfoBanner: React.FC<SalaryInfoBannerProps> = ({
  isExceedingCtc,
  hasAutoAdjustedResidual,
  totalEarnings,
  ctc,
  formatCurrency,
}) => {
  if (isExceedingCtc) {
    return (
      <div className={styles.errorBanner}>
        <TrendingDown size={16} />
        <span>
          Total earnings ({formatCurrency(totalEarnings)}) are more than the annual CTC (
          {formatCurrency(Number(ctc))}
          ). Lower a component or raise the CTC to continue.
        </span>
      </div>
    );
  }

  if (hasAutoAdjustedResidual) {
    return (
      <div className={styles.infoBanner}>
        <Info size={16} />
        <span>The remaining component was adjusted so the total still matches the annual CTC.</span>
      </div>
    );
  }

  return null;
};
