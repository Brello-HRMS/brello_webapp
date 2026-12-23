import { formatClock } from './format';
import styles from './approvalColumns.module.scss';

import type { AdminCorrectionRequest } from '../types';

export const Person = ({ name, sub }: { name: string; sub?: string | null }) => (
  <div className={styles.person}>
    <span className={styles.primary}>{name || 'Unknown employee'}</span>
    {sub && <span className={styles.secondary}>{sub}</span>}
  </div>
);

export const Clip = ({ text }: { text?: string | null }) =>
  text ? (
    <span className={styles.clip} title={text}>
      {text}
    </span>
  ) : (
    <span className={styles.muted}>—</span>
  );

/** "In 9:00 am (was 9:40 am)" / "Out 6:00 pm (auto 11:59 pm)" lines for a correction. */
export const RequestedTimes = ({ request }: { request: AdminCorrectionRequest }) => {
  const isAuto = (request.correction_type ?? 'AUTO_CHECKOUT') === 'AUTO_CHECKOUT';
  const wasOut = isAuto ? request.auto_checkout_at : request.original_check_out_at;
  const lines = [
    request.requested_check_in_at
      ? {
          label: 'In',
          value: request.requested_check_in_at,
          was: request.original_check_in_at,
          wasLabel: 'was',
        }
      : null,
    request.requested_check_out_at
      ? {
          label: 'Out',
          value: request.requested_check_out_at,
          was: wasOut,
          wasLabel: isAuto ? 'auto' : 'was',
        }
      : null,
  ].filter((l): l is NonNullable<typeof l> => !!l);
  if (lines.length === 0) return <span className={styles.muted}>—</span>;
  return (
    <div className={styles.person}>
      {lines.map((l) => (
        <span key={l.label}>
          {l.label} <span className={styles.changed}>{formatClock(l.value)}</span>
          <span className={styles.secondary}>
            {' '}
            ({l.wasLabel} {l.was ? formatClock(l.was) : 'none'})
          </span>
        </span>
      ))}
    </div>
  );
};
