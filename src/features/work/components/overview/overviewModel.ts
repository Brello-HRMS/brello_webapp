import moment from 'moment';

import type { WorkTask, WorkWorkflowStatus } from '../../types/workTypes';

export interface StatusSlice {
  status: WorkWorkflowStatus;
  count: number;
}

export interface WorkloadRow {
  assigneeId: string | null;
  open: number;
  overdue: number;
}

export interface ProjectOverview {
  total: number;
  done: number;
  inProgress: number;
  overdue: number;
  dueThisWeek: number;
  /** 0–100, rounded */
  percentDone: number;
  byStatus: StatusSlice[];
  /** Open items that are overdue or due in the next 7 days, soonest first */
  dueSoon: WorkTask[];
  /** Open items per assignee, busiest first; unassigned last */
  workload: WorkloadRow[];
  /** Most recently changed items */
  recent: WorkTask[];
}

const DUE_SOON_DAYS = 7;
const LIST_SIZE = 6;

/**
 * Summarises a project's work items for the Overview tab. Triage items and
 * sub-items are left out; `today` is an ISO date (YYYY-MM-DD).
 */
export const buildOverview = (
  tasks: WorkTask[],
  statuses: WorkWorkflowStatus[],
  doneStatusIds: Set<string>,
  today: string,
): ProjectOverview => {
  const items = tasks.filter((t) => !t.is_triage);
  const statusById = new Map(statuses.map((s) => [s.id, s]));
  const weekEnd = moment(today).add(DUE_SOON_DAYS, 'days').format('YYYY-MM-DD');

  const isOpen = (t: WorkTask) => !doneStatusIds.has(t.status_id);
  const dueDay = (t: WorkTask) => t.due_date?.slice(0, 10) ?? null;

  const open = items.filter(isOpen);
  const done = items.length - open.length;
  const overdueItems = open.filter((t) => {
    const d = dueDay(t);
    return d !== null && d < today;
  });
  const dueSoon = open
    .filter((t) => {
      const d = dueDay(t);
      return d !== null && d <= weekEnd;
    })
    .sort((a, b) => (dueDay(a) ?? '').localeCompare(dueDay(b) ?? ''));

  const counts = new Map<string, number>();
  items.forEach((t) => counts.set(t.status_id, (counts.get(t.status_id) ?? 0) + 1));

  const workloadMap = new Map<string | null, WorkloadRow>();
  open.forEach((t) => {
    const row = workloadMap.get(t.assignee_id) ?? {
      assigneeId: t.assignee_id,
      open: 0,
      overdue: 0,
    };
    row.open += 1;
    if (overdueItems.includes(t)) row.overdue += 1;
    workloadMap.set(t.assignee_id, row);
  });

  return {
    total: items.length,
    done,
    inProgress: open.filter((t) => statusById.get(t.status_id)?.category === 'IN_PROGRESS').length,
    overdue: overdueItems.length,
    dueThisWeek: dueSoon.length - overdueItems.length,
    percentDone: items.length ? Math.round((done / items.length) * 100) : 0,
    byStatus: statuses.map((status) => ({ status, count: counts.get(status.id) ?? 0 })),
    dueSoon: dueSoon.slice(0, LIST_SIZE),
    workload: [...workloadMap.values()].sort((a, b) => {
      if (a.assigneeId === null) return 1;
      if (b.assigneeId === null) return -1;
      return b.open - a.open;
    }),
    recent: [...items].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, LIST_SIZE),
  };
};
