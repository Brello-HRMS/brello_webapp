import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';

import { getWorkBoard } from '../api/workApi';
import { workKeys } from '../api/workQueryKeys';

import type {
  WorkBoardResponse,
  WorkTask,
  WorkTeamMember,
  WorkWorkflowStatus,
} from '../types/workTypes';

export interface WorkBoardLookups {
  statusById: Map<string, WorkWorkflowStatus>;
  memberById: Map<string, WorkTeamMember>;
  taskById: Map<string, WorkTask>;
  /** Statuses sorted by position */
  statuses: WorkWorkflowStatus[];
  /** Tasks that are not sub-items */
  topLevelTasks: WorkTask[];
  epics: WorkTask[];
  doneStatusIds: Set<string>;
  /** Sub-item counts keyed by parent id: [done, total] */
  subItemProgress: Map<string, { done: number; total: number }>;
  labels: string[];
}

const EMPTY_LOOKUPS: WorkBoardLookups = {
  statusById: new Map(),
  memberById: new Map(),
  taskById: new Map(),
  statuses: [],
  topLevelTasks: [],
  epics: [],
  doneStatusIds: new Set(),
  subItemProgress: new Map(),
  labels: [],
};

export const buildBoardLookups = (board: WorkBoardResponse | undefined): WorkBoardLookups => {
  if (!board) return EMPTY_LOOKUPS;

  const statuses = [...board.statuses].sort((a, b) => a.position - b.position);
  const statusById = new Map(statuses.map((s) => [s.id, s]));
  const doneStatusIds = new Set(statuses.filter((s) => s.category === 'DONE').map((s) => s.id));
  const memberById = new Map(board.teamMembers.map((m) => [m.id, m]));
  const taskById = new Map(board.tasks.map((t) => [t.id, t]));

  const subItemProgress = new Map<string, { done: number; total: number }>();
  const labelSet = new Set<string>();
  for (const task of board.tasks) {
    task.labels?.forEach((l) => labelSet.add(l));
    if (!task.parent_task_id) continue;
    const entry = subItemProgress.get(task.parent_task_id) ?? { done: 0, total: 0 };
    entry.total += 1;
    if (doneStatusIds.has(task.status_id)) entry.done += 1;
    subItemProgress.set(task.parent_task_id, entry);
  }

  const topLevelTasks = board.tasks.filter((t) => !t.parent_task_id);

  return {
    statusById,
    memberById,
    taskById,
    statuses,
    topLevelTasks,
    epics: topLevelTasks.filter((t) => t.task_type === 'EPIC'),
    doneStatusIds,
    subItemProgress,
    labels: [...labelSet].sort((a, b) => a.localeCompare(b)),
  };
};

export const useWorkBoard = (projectId: string | undefined) => {
  const query = useQuery({
    queryKey: workKeys.board(projectId ?? ''),
    queryFn: () => getWorkBoard(projectId as string),
    enabled: !!projectId,
    staleTime: 30 * 1000,
  });

  const lookups = useMemo(() => buildBoardLookups(query.data), [query.data]);

  return { ...query, board: query.data, ...lookups };
};
