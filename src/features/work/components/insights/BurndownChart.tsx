import { useState } from 'react';

import { AXIS_TEXT, GRID_INK, niceTicks, REFERENCE_INK, SERIES_1 } from './chartUtils';
import styles from './Insights.module.scss';

import type { WorkInsights } from '../../types/workTypes';

const W = 560;
const H = 220;
const PAD = { top: 16, right: 64, bottom: 28, left: 36 };

interface BurndownChartProps {
  data: WorkInsights['burndown'];
}

/** Ideal (dashed reference) vs remaining scope. One y-axis, two series, end-labelled. */
export const BurndownChart = ({ data }: BurndownChartProps) => {
  const [hover, setHover] = useState<number | null>(null);
  const maxValue = Math.max(1, ...data.flatMap((d) => [d.ideal, d.actual]));
  const ticks = niceTicks(maxValue);
  const top = ticks[ticks.length - 1];
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const x = (i: number) =>
    PAD.left + (data.length > 1 ? (i / (data.length - 1)) * plotW : plotW / 2);
  const y = (v: number) => PAD.top + plotH - (v / top) * plotH;
  const path = (key: 'ideal' | 'actual') =>
    data
      .map((d, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(d[key]).toFixed(1)}`)
      .join(' ');

  const last = data[data.length - 1];
  const hovered = hover !== null ? data[hover] : null;
  // Keep the two end labels from colliding
  const actualLabelY = y(last.actual);
  const idealLabelY =
    Math.abs(y(last.ideal) - actualLabelY) < 14
      ? actualLabelY + (y(last.ideal) >= actualLabelY ? 14 : -14)
      : y(last.ideal);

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
        aria-label={`Burndown: ${last.actual} points remaining against an ideal of ${last.ideal} by ${last.day}.`}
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
        {data.map((d, i) => (
          <text
            key={d.day}
            x={x(i)}
            y={H - 8}
            textAnchor="middle"
            className={styles.axisText}
            fill={AXIS_TEXT}
          >
            {d.day}
          </text>
        ))}

        {hover !== null && (
          <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + plotH} stroke="#d0d5dd" />
        )}

        <path
          d={path('ideal')}
          fill="none"
          stroke={REFERENCE_INK}
          strokeWidth={2}
          strokeDasharray="5 4"
        />
        <path
          d={path('actual')}
          fill="none"
          stroke={SERIES_1}
          strokeWidth={2}
          strokeLinejoin="round"
        />

        {hovered && hover !== null && (
          <circle
            cx={x(hover)}
            cy={y(hovered.actual)}
            r={4.5}
            fill={SERIES_1}
            stroke="#fff"
            strokeWidth={2}
          />
        )}

        <text x={x(data.length - 1) + 8} y={actualLabelY} dy="0.32em" className={styles.endLabel}>
          {last.actual} left
        </text>
        <text
          x={x(data.length - 1) + 8}
          y={idealLabelY}
          dy="0.32em"
          className={styles.endLabelMuted}
        >
          {last.ideal} ideal
        </text>

        {/* Hit areas wider than the marks */}
        {data.map((d, i) => (
          <rect
            key={`hit-${d.day}`}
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
          <strong>{hovered.day}</strong>
          <span>
            <i className={styles.swatch} style={{ backgroundColor: SERIES_1 }} />
            Remaining <b>{hovered.actual}</b>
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
