import { cx } from '../../utils/cx';

import styles from './Timeline.module.scss';

import type { ScaleSegment } from './timelineUtils';

interface TimelineScaleProps {
  top: ScaleSegment[];
  bottom: ScaleSegment[];
  dayWidth: number;
  totalWidth: number;
}

/** Two-tier sticky date header for the grid */
export const TimelineScale = ({ top, bottom, dayWidth, totalWidth }: TimelineScaleProps) => (
  <div className={styles.scale} style={{ width: totalWidth }} aria-hidden>
    <div className={styles.scaleRow}>
      {top.map((s) => (
        <div
          key={s.key}
          className={styles.scaleTop}
          style={{ left: s.startDay * dayWidth, width: s.days * dayWidth }}
        >
          <span>{s.label}</span>
        </div>
      ))}
    </div>
    <div className={styles.scaleRow}>
      {bottom.map((s) => (
        <div
          key={s.key}
          className={cx(
            styles.scaleBottom,
            s.isWeekend && styles.scaleWeekend,
            s.isToday && styles.scaleToday,
          )}
          style={{ left: s.startDay * dayWidth, width: s.days * dayWidth }}
        >
          {s.label}
        </div>
      ))}
    </div>
  </div>
);

interface TimelineGridProps {
  days: ScaleSegment[] | null;
  gridLines: ScaleSegment[];
  dayWidth: number;
  todayLeft: number | null;
}

/**
 * Single background layer behind every row: weekend shading (week zoom),
 * period grid lines and the today marker.
 */
export const TimelineGrid = ({ days, gridLines, dayWidth, todayLeft }: TimelineGridProps) => (
  <div className={styles.grid} aria-hidden>
    {days
      ?.filter((d) => d.isWeekend)
      .map((d) => (
        <div
          key={d.key}
          className={styles.gridWeekend}
          style={{ left: d.startDay * dayWidth, width: dayWidth }}
        />
      ))}
    {gridLines.map((s) => (
      <div key={s.key} className={styles.gridLine} style={{ left: s.startDay * dayWidth }} />
    ))}
    {todayLeft !== null && (
      <div className={styles.todayLine} style={{ left: todayLeft + dayWidth / 2 }} />
    )}
  </div>
);
