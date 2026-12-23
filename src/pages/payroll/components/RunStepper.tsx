import React from 'react';
import { Check } from 'lucide-react';

import styles from '../PayrollRunDetailPage.module.scss';

export const RUN_STEPS = [
  'Calculate & review',
  'Fix exceptions',
  'Approve & publish',
  'Mark as paid',
] as const;

interface RunStepperProps {
  /** Index of the current step; RUN_STEPS.length means every step is done. */
  current: number;
}

/** Progress through a payroll run: one step is active at a time. */
export const RunStepper: React.FC<RunStepperProps> = ({ current }) => (
  <ol className={styles.stepper} aria-label="Payroll run progress">
    {RUN_STEPS.map((label, index) => {
      const state = index < current ? 'done' : index === current ? 'active' : 'upcoming';
      return (
        <li
          key={label}
          className={`${styles.step} ${styles[`step_${state}`]}`}
          aria-current={state === 'active' ? 'step' : undefined}
        >
          <span className={styles.stepMarker}>
            {state === 'done' ? <Check size={14} aria-hidden /> : index + 1}
          </span>
          <span className={styles.stepLabel}>{label}</span>
        </li>
      );
    })}
  </ol>
);
