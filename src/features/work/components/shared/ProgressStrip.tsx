import { cx } from '../../utils/cx';

import styles from './ProgressStrip.module.scss';

import type { WorkStatusCategory } from '../../types/workTypes';

export type ProgressCounts = Partial<Record<WorkStatusCategory, number>>;

interface ProgressStripProps {
  counts: ProgressCounts;
  /** "slim" is a thin bar without labels, for lists */
  variant?: 'labelled' | 'slim';
  className?: string;
}

/** Done first, so the dark part always equals the "% done" figure */
const SEGMENTS: Array<{ id: WorkStatusCategory; label: string }> = [
  { id: 'DONE', label: 'Done' },
  { id: 'IN_PROGRESS', label: 'In progress' },
  { id: 'BLOCKED', label: 'Blocked' },
  { id: 'TODO', label: 'To do' },
];

/** Where a project's tasks stand: done, in progress, blocked and to do. */
export const ProgressStrip = ({ counts, variant = 'labelled', className }: ProgressStripProps) => {
  const segments = SEGMENTS.map((s) => ({ ...s, count: counts[s.id] ?? 0 })).filter(
    (s) => s.count > 0,
  );
  const total = segments.reduce((n, s) => n + s.count, 0);
  const isSlim = variant === 'slim';
  if (total === 0) return isSlim ? <span className={cx(styles.empty, className)} /> : null;

  return (
    <span
      className={cx(styles.strip, isSlim && styles.slim, className)}
      role="img"
      aria-label={segments.map((s) => `${s.count} ${s.label.toLowerCase()}`).join(', ')}
    >
      {segments.map((s) => (
        <span
          key={s.id}
          className={styles.segment}
          style={{ flexGrow: s.count }}
          title={`${s.label}: ${s.count}`}
        >
          {!isSlim && <span className={styles.label}>{s.label}</span>}
          <span className={cx(styles.bar, styles[`bar_${s.id}`])}>{!isSlim && s.count}</span>
        </span>
      ))}
    </span>
  );
};
