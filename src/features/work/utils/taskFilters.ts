import type { WorkTask, WorkTaskPriority, WorkTaskType } from '../types/workTypes';

export const UNASSIGNED = 'unassigned';

export interface WorkTaskFilters {
  text: string;
  /** user ids, or UNASSIGNED */
  assignees: string[];
  priorities: WorkTaskPriority[];
  types: WorkTaskType[];
  labels: string[];
  flaggedOnly: boolean;
  hideDone: boolean;
}

export const EMPTY_FILTERS: WorkTaskFilters = {
  text: '',
  assignees: [],
  priorities: [],
  types: [],
  labels: [],
  flaggedOnly: false,
  hideDone: false,
};

/** URL search-param keys owned by the filter bar */
const FILTER_PARAM_KEYS = ['q', 'assignee', 'priority', 'type', 'label', 'flagged', 'hideDone'];

const splitList = (value: string | null): string[] =>
  value
    ? value
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean)
    : [];

export const filtersFromParams = (params: URLSearchParams): WorkTaskFilters => ({
  text: params.get('q') ?? '',
  assignees: splitList(params.get('assignee')),
  priorities: splitList(params.get('priority')) as WorkTaskPriority[],
  types: splitList(params.get('type')) as WorkTaskType[],
  labels: splitList(params.get('label')),
  flaggedOnly: params.get('flagged') === '1',
  hideDone: params.get('hideDone') === '1',
});

/** Writes filters into a copy of `base`, leaving unrelated params (e.g. ?task=) untouched */
export const applyFiltersToParams = (
  base: URLSearchParams,
  filters: WorkTaskFilters,
): URLSearchParams => {
  const next = new URLSearchParams(base);
  FILTER_PARAM_KEYS.forEach((k) => next.delete(k));
  if (filters.text.trim()) next.set('q', filters.text.trim());
  if (filters.assignees.length) next.set('assignee', filters.assignees.join(','));
  if (filters.priorities.length) next.set('priority', filters.priorities.join(','));
  if (filters.types.length) next.set('type', filters.types.join(','));
  if (filters.labels.length) next.set('label', filters.labels.join(','));
  if (filters.flaggedOnly) next.set('flagged', '1');
  if (filters.hideDone) next.set('hideDone', '1');
  return next;
};

/** Serialised form stored in a saved filter's `query` column */
export const serializeFilters = (filters: WorkTaskFilters): string =>
  applyFiltersToParams(new URLSearchParams(), filters).toString();

export const deserializeFilters = (query: string): WorkTaskFilters =>
  filtersFromParams(new URLSearchParams(query));

export const countActiveFilters = (filters: WorkTaskFilters): number =>
  (filters.text.trim() ? 1 : 0) +
  filters.assignees.length +
  filters.priorities.length +
  filters.types.length +
  filters.labels.length +
  (filters.flaggedOnly ? 1 : 0) +
  (filters.hideDone ? 1 : 0);

export const matchesFilters = (
  task: WorkTask,
  filters: WorkTaskFilters,
  doneStatusIds: Set<string>,
): boolean => {
  const text = filters.text.trim().toLowerCase();
  if (
    text &&
    !task.title.toLowerCase().includes(text) &&
    !task.task_key.toLowerCase().includes(text) &&
    !(task.labels ?? []).some((l) => l.toLowerCase().includes(text))
  ) {
    return false;
  }
  if (filters.assignees.length) {
    const key = task.assignee_id ?? UNASSIGNED;
    if (!filters.assignees.includes(key)) return false;
  }
  if (filters.priorities.length && !filters.priorities.includes(task.priority)) return false;
  if (filters.types.length && !filters.types.includes(task.task_type)) return false;
  if (filters.labels.length && !filters.labels.some((l) => (task.labels ?? []).includes(l))) {
    return false;
  }
  if (filters.flaggedOnly && !task.is_flagged) return false;
  if (filters.hideDone && doneStatusIds.has(task.status_id)) return false;
  return true;
};

export type TaskSortKey = 'manual' | 'priority' | 'due' | 'updated' | 'key';

/** `priorityRank` gives 0 for the project's highest priority (needed for 'priority') */
export const sortTasks = (
  tasks: WorkTask[],
  sortKey: TaskSortKey,
  priorityRank: (priority: string) => number = () => 0,
): WorkTask[] => {
  const sorted = [...tasks];
  switch (sortKey) {
    case 'priority':
      return sorted.sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority));
    case 'due':
      return sorted.sort((a, b) => {
        if (!a.due_date) return 1;
        if (!b.due_date) return -1;
        return a.due_date.localeCompare(b.due_date);
      });
    case 'updated':
      return sorted.sort((a, b) => (b.updated_at ?? '').localeCompare(a.updated_at ?? ''));
    case 'key':
      return sorted.sort(
        (a, b) => Number(a.task_key.split('-').pop()) - Number(b.task_key.split('-').pop()),
      );
    case 'manual':
    default:
      return sorted.sort((a, b) => a.position - b.position);
  }
};
