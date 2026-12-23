import React from 'react';

import { REIMBURSEMENT_FILTERS, type ReimbursementFilterKey } from '../../utils/statusFilters';

import styles from './StatusFilterChips.module.scss';

interface StatusFilterChipsProps {
  value: ReimbursementFilterKey;
  onChange: (value: ReimbursementFilterKey) => void;
  /** Put "All" first (employee view) instead of last (admin view, which defaults to Pending) */
  allFirst?: boolean;
}

export const StatusFilterChips: React.FC<StatusFilterChipsProps> = ({
  value,
  onChange,
  allFirst = false,
}) => {
  const filters = allFirst
    ? [
        ...REIMBURSEMENT_FILTERS.filter((f) => f.key === 'all'),
        ...REIMBURSEMENT_FILTERS.filter((f) => f.key !== 'all'),
      ]
    : REIMBURSEMENT_FILTERS;

  return (
    <div className={styles.chips} role="group" aria-label="Filter by status">
      {filters.map((f) => (
        <button
          key={f.key}
          type="button"
          className={`${styles.chip} ${value === f.key ? styles.active : ''}`}
          aria-pressed={value === f.key}
          onClick={() => onChange(f.key)}
        >
          {f.label}
        </button>
      ))}
    </div>
  );
};
