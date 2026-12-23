import { useState } from 'react';

import { AXIS_TEXT, GRID_INK, niceTicks, SERIES_1 } from './chartUtils';
import styles from './Insights.module.scss';

import type { WorkInsights } from '../../types/workTypes';

const W = 560;
const H = 220;
const PAD = { top: 20, right: 12, bottom: 32, left: 36 };
const MAX_BAR = 44;
const RADIUS = 4;

interface VelocityChartProps {
  data: WorkInsights['velocity'];
}

/** Bar path with 4px rounded top corners, square at the baseline */
const barPath = (x: number, y: number, w: number, h: number) => {
  const r = Math.min(RADIUS, h, w / 2);
  return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`;
};

/** Completed story points per finished sprint — one series, value on each cap */
export const VelocityChart = ({ data }: VelocityChartProps) => {
  const [hover, setHover] = useState<number | null>(null);
  const ticks = niceTicks(Math.max(1, ...data.map((d) => d.points)));
  const top = ticks[ticks.length - 1];
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const slot = plotW / data.length;
  const barW = Math.min(MAX_BAR, slot * 0.6);
  const y = (v: number) => PAD.top + plotH - (v / top) * plotH;
  const average = data.reduce((acc, d) => acc + d.points, 0) / data.length;

  return (
    <div className={styles.chartWrap}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className={styles.svg}
        role="img"
        aria-label={`Velocity across ${data.length} completed sprints, averaging ${average.toFixed(1)} points.`}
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
        {data.map((d, i) => {
          const cx = PAD.left + slot * i + slot / 2;
          const h = Math.max(0, PAD.top + plotH - y(d.points));
          const label = d.name.length > 12 ? `${d.name.slice(0, 11)}…` : d.name;
          return (
            <g key={`${d.name}-${i}`} onMouseEnter={() => setHover(i)}>
              <rect
                x={PAD.left + slot * i}
                y={PAD.top}
                width={slot}
                height={plotH}
                fill="transparent"
              />
              {h > 0 && (
                <path
                  d={barPath(cx - barW / 2, y(d.points), barW, h)}
                  fill={SERIES_1}
                  opacity={hover === null || hover === i ? 1 : 0.55}
                />
              )}
              <text x={cx} y={y(d.points) - 6} textAnchor="middle" className={styles.capLabel}>
                {d.points}
              </text>
              <text
                x={cx}
                y={H - 10}
                textAnchor="middle"
                className={styles.axisText}
                fill={AXIS_TEXT}
              >
                {label}
              </text>
            </g>
          );
        })}
      </svg>
      {hover !== null && (
        <div
          className={styles.tooltip}
          style={{
            left: `${((PAD.left + slot * hover + slot / 2) / W) * 100}%`,
            top: `${(y(data[hover].points) / H) * 100}%`,
          }}
          role="status"
        >
          <strong>{data[hover].name}</strong>
          <span>
            <i className={styles.swatch} style={{ backgroundColor: SERIES_1 }} />
            Completed <b>{data[hover].points} pts</b>
          </span>
        </div>
      )}
      <p className={styles.chartFootnote}>Average {average.toFixed(1)} points per sprint</p>
    </div>
  );
};
