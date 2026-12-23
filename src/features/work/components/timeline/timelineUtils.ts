import moment, { type Moment } from 'moment';

import type { WorkTask } from '../../types/workTypes';

export const ISO = 'YYYY-MM-DD';

export type TimelineZoom = 'weeks' | 'months' | 'quarters';

interface ZoomConfig {
  label: string;
  /** Pixel width of one day */
  dayWidth: number;
  /** Unit the visible range snaps to */
  align: 'isoWeek' | 'month' | 'quarter';
  /** Padding around the scheduled work, in days */
  padDays: number;
  /** Minimum visible span, in days */
  minDays: number;
}

export const ZOOM_CONFIG: Record<TimelineZoom, ZoomConfig> = {
  weeks: { label: 'Weeks', dayWidth: 32, align: 'isoWeek', padDays: 14, minDays: 56 },
  months: { label: 'Months', dayWidth: 10, align: 'month', padDays: 31, minDays: 183 },
  quarters: { label: 'Quarters', dayWidth: 3.5, align: 'quarter', padDays: 62, minDays: 365 },
};

/** Width of the sticky task-name pane, in px */
export const LEFT_PANE_WIDTH = 304;
export const ROW_HEIGHT = 36;

export interface TimelineRange {
  start: Moment;
  totalDays: number;
}

export interface DaySpan {
  /** Inclusive ISO dates */
  start: string;
  end: string;
}

/** Visible span of a task: start→due, or a single day when only one date is set */
export const taskSpan = (task: Pick<WorkTask, 'start_date' | 'due_date'>): DaySpan | null => {
  const start = task.start_date ?? task.due_date;
  const end = task.due_date ?? task.start_date;
  if (!start || !end) return null;
  return start <= end ? { start, end } : { start: end, end: start };
};

/** Union of several spans (used to derive an epic bar from its children) */
export const mergeSpans = (spans: Array<DaySpan | null>): DaySpan | null =>
  spans.reduce<DaySpan | null>((acc, s) => {
    if (!s) return acc;
    if (!acc) return { ...s };
    return {
      start: s.start < acc.start ? s.start : acc.start,
      end: s.end > acc.end ? s.end : acc.end,
    };
  }, null);

export const computeRange = (spans: DaySpan[], zoom: TimelineZoom): TimelineRange => {
  const cfg = ZOOM_CONFIG[zoom];
  const today = moment().startOf('day');
  let min = today.clone();
  let max = today.clone();
  spans.forEach((s) => {
    const a = moment(s.start, ISO);
    const b = moment(s.end, ISO);
    if (a.isBefore(min)) min = a;
    if (b.isAfter(max)) max = b;
  });

  const start = min.clone().subtract(cfg.padDays, 'days').startOf(cfg.align);
  let end = max.clone().add(cfg.padDays, 'days').endOf(cfg.align).startOf('day');
  if (end.diff(start, 'days') + 1 < cfg.minDays) {
    end = start
      .clone()
      .add(cfg.minDays - 1, 'days')
      .endOf(cfg.align)
      .startOf('day');
  }
  return { start, totalDays: end.diff(start, 'days') + 1 };
};

export const dayIndex = (range: TimelineRange, iso: string): number =>
  moment(iso, ISO).diff(range.start, 'days');

export const shiftIso = (iso: string, days: number): string =>
  moment(iso, ISO).add(days, 'days').format(ISO);

export interface ScaleSegment {
  key: string;
  startDay: number;
  days: number;
  label: string;
  /** Only used for day cells in week zoom */
  isWeekend?: boolean;
  isToday?: boolean;
}

const buildSegments = (
  range: TimelineRange,
  unit: 'day' | 'isoWeek' | 'month' | 'quarter',
  format: (m: Moment) => string,
): ScaleSegment[] => {
  const segments: ScaleSegment[] = [];
  const end = range.start.clone().add(range.totalDays, 'days');
  const today = moment().format(ISO);
  let cursor = range.start.clone();
  while (cursor.isBefore(end)) {
    const next =
      unit === 'day'
        ? cursor.clone().add(1, 'day')
        : cursor
            .clone()
            .startOf(unit)
            .add(1, unit === 'isoWeek' ? 'week' : unit);
    const segEnd = next.isAfter(end) ? end : next;
    const startDay = cursor.diff(range.start, 'days');
    segments.push({
      key: cursor.format(ISO),
      startDay,
      days: segEnd.diff(cursor, 'days'),
      label: format(cursor),
      isWeekend: unit === 'day' ? cursor.isoWeekday() >= 6 : undefined,
      isToday: unit === 'day' ? cursor.format(ISO) === today : undefined,
    });
    cursor = segEnd;
  }
  return segments;
};

/** Two-tier header: [top, bottom] */
export const buildScale = (
  range: TimelineRange,
  zoom: TimelineZoom,
): [ScaleSegment[], ScaleSegment[]] => {
  switch (zoom) {
    case 'weeks':
      return [
        buildSegments(range, 'month', (m) => m.format('MMMM YYYY')),
        buildSegments(range, 'day', (m) => m.format('D')),
      ];
    case 'months':
      return [
        buildSegments(range, 'month', (m) => m.format('MMMM YYYY')),
        buildSegments(range, 'isoWeek', (m) => m.format('D')),
      ];
    case 'quarters':
    default:
      return [
        buildSegments(range, 'quarter', (m) => `Q${m.quarter()} ${m.format('YYYY')}`),
        buildSegments(range, 'month', (m) => m.format('MMM')),
      ];
  }
};

export type DragMode = 'move' | 'start' | 'end';

/**
 * Translates a bar drag into a task patch. Moving shifts whichever dates exist;
 * resizing writes the edge being dragged (creating it if it was implied).
 */
export const dragPatch = (
  task: Pick<WorkTask, 'start_date' | 'due_date'>,
  mode: DragMode,
  deltaDays: number,
): { start_date?: string | null; due_date?: string | null } | null => {
  const span = taskSpan(task);
  if (!span || deltaDays === 0) return null;
  if (mode === 'move') {
    return {
      ...(task.start_date ? { start_date: shiftIso(task.start_date, deltaDays) } : {}),
      ...(task.due_date ? { due_date: shiftIso(task.due_date, deltaDays) } : {}),
    };
  }
  if (mode === 'start') {
    const next = shiftIso(span.start, deltaDays);
    return next > span.end ? null : { start_date: next };
  }
  const next = shiftIso(span.end, deltaDays);
  return next < span.start ? null : { due_date: next };
};

/** Delta allowed for a resize so the bar never inverts */
export const clampDelta = (span: DaySpan, mode: DragMode, delta: number): number => {
  const length = moment(span.end, ISO).diff(moment(span.start, ISO), 'days');
  if (mode === 'start') return Math.min(delta, length);
  if (mode === 'end') return Math.max(delta, -length);
  return delta;
};
