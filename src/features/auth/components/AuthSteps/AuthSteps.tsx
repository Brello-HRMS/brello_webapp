import React from 'react';
import { Check } from 'lucide-react';

import styles from './AuthSteps.module.scss';

export const SIGNUP_STEPS = ['Your details', 'Confirm email', 'Your workspace'] as const;

interface AuthStepsProps {
  /** 1-based number of the step the person is on. */
  current: 1 | 2 | 3;
}

/** Three-step progress shown above the sign-up forms. */
export const AuthSteps: React.FC<AuthStepsProps> = ({ current }) => (
  <ol className={styles.steps} aria-label={`Step ${current} of ${SIGNUP_STEPS.length}`}>
    {SIGNUP_STEPS.map((label, i) => {
      const n = i + 1;
      const state = n < current ? styles.done : n === current ? styles.active : '';
      return (
        <li
          key={label}
          className={`${styles.step} ${state}`}
          aria-current={n === current ? 'step' : undefined}
        >
          <span className={styles.dot}>
            {n < current ? <Check size={12} strokeWidth={3} /> : n}
          </span>
          <span className={styles.label}>{label}</span>
        </li>
      );
    })}
  </ol>
);
