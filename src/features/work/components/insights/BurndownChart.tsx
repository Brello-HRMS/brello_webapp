import { useState } from 'react';

import { formatLongDate, formatShortDate } from '../../utils/workFormat';

import { AXIS_TEXT, GRID_INK, niceTicks, REFERENCE_INK, SERIES_1 } from './chartUtils';
import styles from './Insights.module.scss';

import type { WorkBurndownPoint } from '../../types/workTypes';

const W = 560;
const H = 220;
const PAD = { top: 16, right: 64, bottom: 28, left: 36 };
/** Most x-axis labels shown before thinning them out */
const MAX_X_LABELS = 8;

interface BurndownChartProps {
  data: WorkBurndownPoint[];
}

/**
 * Ideal (dashed reference) vs recorded remaining scope. One y-axis, two series,
 * end-labelled. Days with no recorded value (future, or before tracking began)
 * leave a gap in the remaining line.
 */
export const BurndownChart = ({ data }: BurndownChartProps) => {
  const [hover, setHover] = useState<number | null>(null);
  const maxValue = Math.max(1, ...data.flatMap((d) => [d.ideal, d.actual ?? 0]));
  const ticks = niceTicks(maxValue);
  const top = ticks[ticks.length - 1];
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const x = (i: number) =>
    PAD.left + (data.length > 1 ? (i / (data.length - 1)) * plotW : plotW / 2);
  const y = (v: number) => PAD.top + plotH - (v / top) * plotH;

  const idealPath = data
    .map((d, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(d.ideal).toFixed(1)}`)
    .join(' ');
  // Start a new segment after every gap
  const actualPath = data
    .map((d, i) => {
      if (d.actual === null) return '';
      const continues = i > 0 && data[i - 1].actual !== null;
      return `${continues ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.actual).toFixed(1)}`;
    })
    .join(' ');

  const lastKnownIndex = data.reduce((acc, d, i) => (d.actual !== null ? i : acc), -1);
  const lastKnown = lastKnownIndex >= 0 ? data[lastKnownIndex] : null;
  const lastPoint = data[data.length - 1];
  const labelEvery = Math.ceil(data.length / MAX_X_LABELS);
  const hovered = hover !== null ? data[hover] : null;

  // Keep the two end labels from colliding when they share the last column
  const actualLabelY = lastKnown?.actual != null ? y(lastKnown.actual) : null;
  const idealLabelY =
    actualLabelY !== null &&
    lastKnownIndex === data.length - 1 &&
    Math.abs(y(lastPoint.ideal) - actualLabelY) < 14
      ? actualLabelY + (y(lastPoint.ideal) >= actualLabelY ? 14 : -14)
      : y(lastPoint.ideal);

  const summary = lastKnown
    ? `Burndown: ${lastKnown.actual} points remaining on ${formatLongDate(lastKnown.date)}, against an ideal of ${lastKnown.ideal}.`
    : 'Burndown: no remaining scope recorded yet.';

  return (
    <div className={styles.chartWrap}>
      <ul className={styles.legend} aria-hidden>
        <li>
          <span className={styles.legendLine} style={{ borderColor: SERIES_1 }} />
          Remaining
        </li>
        <li>
          <span className={styles.legendLineDashed} style={{ borderColor: REFERENCE_INK }} />
          Ideal
        </li>
      </ul>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className={styles.svg}
        role="img"
        aria-label={summary}
        onMouseLeave={() => setHover(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke={GRID_INK} />
            <text
              x={PAD.left - 8}
              y={y(t)}
              dy="0.32em"
              textAnchor="end"
              className={styles.axisText}
              fill={AXIS_TEXT}
            >
              {t}
            </text>
          </g>
        ))}
        {data.map((d, i) =>
          i % labelEvery === 0 || i === data.length - 1 ? (
            <text
              key={d.date}
              x={x(i)}
              y={H - 8}
              textAnchor="middle"
              className={styles.axisText}
              fill={AXIS_TEXT}
            >
              {formatShortDate(d.date)}
            </text>
          ) : null,
        )}

        {hover !== null && (
          <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + plotH} stroke="#d0d5dd" />
        )}

        <path
          d={idealPath}
          fill="none"
          stroke={REFERENCE_INK}
          strokeWidth={2}
          strokeDasharray="5 4"
        />
        {actualPath && (
          <path
            d={actualPath}
            fill="none"
            stroke={SERIES_1}
            strokeWidth={2}
            strokeLinejoin="round"
          />
        )}
        {/* A lone recorded day has no line to draw; mark it with a dot */}
        {data.map((d, i) =>
          d.actual !== null &&
          (i === 0 || data[i - 1].actual === null) &&
          (i === data.length - 1 || data[i + 1].actual === null) ? (
            <circle key={`dot-${d.date}`} cx={x(i)} cy={y(d.actual)} r={3} fill={SERIES_1} />
          ) : null,
        )}

        {hovered && hover !== null && hovered.actual !== null && (
          <circle
            cx={x(hover)}
            cy={y(hovered.actual)}
            r={4.5}
            fill={SERIES_1}
            stroke="#fff"
            strokeWidth={2}
          />
        )}

        {lastKnown && actualLabelY !== null && (
          <text x={x(lastKnownIndex) + 8} y={actualLabelY} dy="0.32em" className={styles.endLabel}>
            {lastKnown.actual} left
          </text>
        )}
        <text
          x={x(data.length - 1) + 8}
          y={idealLabelY}
          dy="0.32em"
          className={styles.endLabelMuted}
        >
          {lastPoint.ideal} ideal
        </text>

        {/* Hit areas wider than the marks */}
        {data.map((d, i) => (
          <rect
            key={`hit-${d.date}`}
            x={x(i) - plotW / (2 * Math.max(1, data.length - 1))}
            y={PAD.top}
            width={plotW / Math.max(1, data.length - 1)}
            height={plotH}
            fill="transparent"
            onMouseEnter={() => setHover(i)}
          />
        ))}
      </svg>
      {hovered && hover !== null && (
        <div
          className={styles.tooltip}
          style={{ left: `${(x(hover) / W) * 100}%`, top: `${(PAD.top / H) * 100}%` }}
          role="status"
        >
          <strong>{formatLongDate(hovered.date)}</strong>
          <span>
            <i className={styles.swatch} style={{ backgroundColor: SERIES_1 }} />
            Remaining <b>{hovered.actual ?? '—'}</b>
          </span>
          <span>
            <i className={styles.swatch} style={{ backgroundColor: REFERENCE_INK }} />
            Ideal <b>{hovered.ideal}</b>
          </span>
        </div>
      )}
    </div>
  );
};
