import React from 'react';

import { BillingCycle } from '../../types';

import styles from './BillingCycleToggle.module.scss';

interface BillingCycleToggleProps {
  value: BillingCycle;
  onChange: (cycle: BillingCycle) => void;
  discountPercent?: number;
}

export const BillingCycleToggle: React.FC<BillingCycleToggleProps> = ({
  value,
  onChange,
  discountPercent,
}) => {
  const isYearly = value === BillingCycle.ANNUAL;

  return (
    <div className={styles.wrapper}>
      <span className={`${styles.label} ${!isYearly ? styles.active : ''}`}>Monthly</span>
      <button
        type="button"
        role="switch"
        aria-checked={isYearly}
        className={`${styles.toggle} ${isYearly ? styles.on : styles.off}`}
        onClick={() => onChange(isYearly ? BillingCycle.MONTHLY : BillingCycle.ANNUAL)}
      >
        <span className={styles.thumb} />
      </button>
      <span className={`${styles.label} ${isYearly ? styles.active : ''}`}>
        Yearly
        {discountPercent && discountPercent > 0 ? (
          <>
            {' '}
            <span className={styles.saveBadge}>Save {discountPercent}%</span>
          </>
        ) : null}
      </span>
    </div>
  );
};
