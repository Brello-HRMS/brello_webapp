import { Button } from '../../../../components/ui/Button/Button';

import styles from './WorkShared.module.scss';

import type { ReactNode } from 'react';

interface WorkEmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  compact?: boolean;
}

export const WorkEmptyState = ({
  icon,
  title,
  description,
  action,
  compact = false,
}: WorkEmptyStateProps) => (
  <div className={compact ? styles.emptyCompact : styles.empty}>
    {icon && <div className={styles.emptyIcon}>{icon}</div>}
    <p className={styles.emptyTitle}>{title}</p>
    {description && <p className={styles.emptyDescription}>{description}</p>}
    {action && <div className={styles.emptyAction}>{action}</div>}
  </div>
);

export const WorkErrorState = ({ onRetry }: { onRetry: () => void }) => (
  <WorkEmptyState
    title="This view could not be loaded"
    description="Check your connection and try again."
    action={
      <Button variant="outline" size="sm" onClick={onRetry}>
        Try again
      </Button>
    }
  />
);

/** Grey placeholder blocks shown while a view loads */
export const WorkSkeleton = ({
  rows = 6,
  variant = 'list',
}: {
  rows?: number;
  variant?: 'list' | 'board';
}) => {
  if (variant === 'board') {
    return (
      <div className={styles.skeletonBoard} aria-busy="true" aria-label="Loading board">
        {Array.from({ length: 4 }).map((_, col) => (
          <div key={col} className={styles.skeletonColumn}>
            <div className={styles.skeletonLine} style={{ width: '40%' }} />
            {Array.from({ length: 3 - (col % 2) }).map((__, i) => (
              <div key={i} className={styles.skeletonCard} />
            ))}
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className={styles.skeletonList} aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className={styles.skeletonRow}>
          <div className={styles.skeletonLine} style={{ width: `${30 + ((i * 17) % 50)}%` }} />
        </div>
      ))}
    </div>
  );
};
