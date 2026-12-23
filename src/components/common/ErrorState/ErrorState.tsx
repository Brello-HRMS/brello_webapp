import React from 'react';
import { AlertCircle, RotateCw } from 'lucide-react';

import styles from './ErrorState.module.scss';

export interface ErrorStateProps {
  title?: string;
  description?: string;
  /** Shows a "Try again" button when given */
  onRetry?: () => void;
  /** Optional secondary action, e.g. a "Back to list" link */
  children?: React.ReactNode;
}

/** Shown when a page's data fails to load. Use instead of an empty state on errors. */
export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Something went wrong',
  description = "We couldn't load this. Check your connection and try again.",
  onRetry,
  children,
}) => (
  <div className={styles.container} role="alert">
    <AlertCircle size={32} className={styles.icon} aria-hidden />
    <h2 className={styles.title}>{title}</h2>
    <p className={styles.description}>{description}</p>
    <div className={styles.actions}>
      {onRetry && (
        <button type="button" className={styles.retry} onClick={onRetry}>
          <RotateCw size={16} aria-hidden />
          Try again
        </button>
      )}
      {children}
    </div>
  </div>
);
