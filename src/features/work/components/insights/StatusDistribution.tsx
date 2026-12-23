import { useState } from 'react';

import styles from './Insights.module.scss';

import type { WorkInsights } from '../../types/workTypes';

interface StatusDistributionProps {
  data: WorkInsights['byStatus'];
  total: number;
}

/**
 * One whole split into parts: a segmented bar in the workflow's own status
 * colors (identity), with a legend that also carries every count.
 */
export const StatusDistribution = ({ data, total }: StatusDistributionProps) => {
  const [hoverId, setHoverId] = useState<string | null>(null);
  const segments = data.filter((d) => d.count > 0);

  return (
    <div className={styles.distribution}>
      <div
        className={styles.segmentBar}
        role="img"
        aria-label={segments.map((s) => `${s.name}: ${s.count}`).join(', ')}
        onMouseLeave={() => setHoverId(null)}
      >
        {segments.map((s) => (
          <span
            key={s.status_id}
            className={styles.segment}
            style={{
              flexGrow: s.count,
              backgroundColor: s.color,
              opacity: hoverId === null || hoverId === s.status_id ? 1 : 0.45,
            }}
            onMouseEnter={() => setHoverId(s.status_id)}
            title={`${s.name}: ${s.count} (${Math.round((s.count / total) * 100)}%)`}
          />
        ))}
      </div>
      <ul className={styles.distributionLegend}>
        {data.map((s) => {
          const pct = total > 0 ? Math.round((s.count / total) * 100) : 0;
          return (
            <li
              key={s.status_id}
              className={hoverId === s.status_id ? styles.legendRowActive : undefined}
              onMouseEnter={() => setHoverId(s.status_id)}
              onMouseLeave={() => setHoverId(null)}
            >
              <span className={styles.swatchLarge} style={{ backgroundColor: s.color }} />
              <span className={styles.legendName}>{s.name}</span>
              <span className={styles.legendValue}>{s.count}</span>
              <span className={styles.legendPct}>{pct}%</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
