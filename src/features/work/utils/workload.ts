import moment from 'moment';

import type { WorkTask } from '../types/workTypes';

const ISO = 'YYYY-MM-DD';

/** 'overdue' | week start (YYYY-MM-DD) | 'later' | 'none' */
export type WorkloadBucketId = string;

export interface WorkloadColumn {
  id: WorkloadBucketId;
  label: string;
  /** Week columns are compared against the weekly capacity */
  isWeek: boolean;
}

export interface WorkloadCell {
  tasks: WorkTask[];
  /** Points (sprints mode) or task count (simple mode) */
  load: number;
}

export interface WorkloadRow {
  /** Member id, or null for unassigned work */
  assigneeId: string | null;
  cells: Map<WorkloadBucketId, WorkloadCell>;
  totalTasks: number;
  /** Week columns whose load is over capacity */
  overloadedWeeks: number;
}

export interface WorkloadOptions {
  /** Monday of the first week shown */
  weekStart: string;
  weeks: number;
  /** Sum story points instead of counting tasks */
  usePoints: boolean;
  capacity: number;
  /** Today, for the overdue column (defaults to the real date) */
  today?: string;
}

/** Monday of the week that contains `date` */
export const startOfWeek = (date: string): string =>
  moment(date, ISO).startOf('isoWeek').format(ISO);

export const buildWorkloadColumns = (weekStart: string, weeks: number): WorkloadColumn[] => {
  const columns: WorkloadColumn[] = [{ id: 'overdue', label: 'Overdue', isWeek: false }];
  for (let i = 0; i < weeks; i += 1) {
    const start = moment(weekStart, ISO).add(i, 'weeks');
    const end = start.clone().add(6, 'days');
    const sameMonth = start.month() === end.month();
    columns.push({
      id: start.format(ISO),
      label: `${start.format('D MMM')} – ${end.format(sameMonth ? 'D' : 'D MMM')}`,
      isWeek: true,
    });
  }
  columns.push({ id: 'later', label: 'Later', isWeek: false });
  columns.push({ id: 'none', label: 'No date', isWeek: false });
  return columns;
};

/**
 * Which column an open task falls in. It is scheduled by its due date, or its
 * start date when it has no due date. Past-due work (before today) is
 * "overdue" whatever week is shown; work before the first shown week that is
 * not yet due goes in the first week.
 */
export const bucketFor = (
  task: Pick<WorkTask, 'due_date' | 'start_date'>,
  { weekStart, weeks, today }: Pick<WorkloadOptions, 'weekStart' | 'weeks' | 'today'>,
): WorkloadBucketId => {
  const date = task.due_date ?? task.start_date;
  if (!date) return 'none';
  const now = today ?? moment().format(ISO);
  if (task.due_date && task.due_date < now) return 'overdue';
  const lastDay = moment(weekStart, ISO)
    .add(weeks * 7 - 1, 'days')
    .format(ISO);
  if (date > lastDay) return 'later';
  if (date < weekStart) return weekStart;
  return startOfWeek(date);
};

export const loadOf = (task: Pick<WorkTask, 'story_points'>, usePoints: boolean): number =>
  usePoints ? (task.story_points ?? 0) : 1;

/**
 * Open work per person, bucketed by week. Epics, triage requests and done
 * tasks are left out. Rows are sorted by most overloaded, then most tasks;
 * unassigned work is always last.
 */
export const buildWorkload = (
  tasks: WorkTask[],
  doneStatusIds: Set<string>,
  options: WorkloadOptions,
): WorkloadRow[] => {
  const rows = new Map<string | null, WorkloadRow>();
  for (const task of tasks) {
    if (task.task_type === 'EPIC' || task.is_triage || doneStatusIds.has(task.status_id)) continue;
    const key = task.assignee_id ?? null;
    const row = rows.get(key) ?? {
      assigneeId: key,
      cells: new Map<WorkloadBucketId, WorkloadCell>(),
      totalTasks: 0,
      overloadedWeeks: 0,
    };
    const bucket = bucketFor(task, options);
    const cell = row.cells.get(bucket) ?? { tasks: [], load: 0 };
    cell.tasks.push(task);
    cell.load += loadOf(task, options.usePoints);
    row.cells.set(bucket, cell);
    row.totalTasks += 1;
    rows.set(key, row);
  }

  for (const row of rows.values()) {
    if (row.assigneeId === null) continue;
    row.overloadedWeeks = [...row.cells.entries()].filter(
      ([id, cell]) => /^\d{4}-/.test(id) && cell.load > options.capacity,
    ).length;
  }

  return [...rows.values()].sort((a, b) => {
    if (a.assigneeId === null) return 1;
    if (b.assigneeId === null) return -1;
    return b.overloadedWeeks - a.overloadedWeeks || b.totalTasks - a.totalTasks;
  });
};
