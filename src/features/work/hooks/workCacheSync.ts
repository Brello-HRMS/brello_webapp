import { workKeys } from '../api/workQueryKeys';

import type { QueryClient } from '@tanstack/react-query';
import type { WorkBoardResponse, WorkTask } from '../types/workTypes';

/**
 * Keeps the cached board in step with what the server returned, so a task
 * change doesn't refetch the whole project. Board entries carry no description
 * (the server leaves it out), except triage items.
 */
const toBoardTask = (task: WorkTask): WorkTask => {
  if (task.is_triage) return task;
  const { description: _omitted, ...rest } = task;
  return rest;
};

export function mergeTasksIntoBoard(qc: QueryClient, projectId: string, tasks: WorkTask[]) {
  if (tasks.length === 0) return;
  qc.setQueryData<WorkBoardResponse>(workKeys.board(projectId), (board) => {
    if (!board) return board;
    const incoming = new Map(tasks.map((t) => [t.id, toBoardTask(t)]));
    const next = board.tasks.map((t) => {
      const fresh = incoming.get(t.id);
      if (!fresh) return t;
      incoming.delete(t.id);
      return fresh;
    });
    // Whatever is left is new (created or cloned)
    return { ...board, tasks: [...next, ...incoming.values()] };
  });
}

export function removeTasksFromBoard(qc: QueryClient, projectId: string, taskIds: string[]) {
  const gone = new Set(taskIds);
  qc.setQueryData<WorkBoardResponse>(workKeys.board(projectId), (board) =>
    board ? { ...board, tasks: board.tasks.filter((t) => !gone.has(t.id)) } : board,
  );
  taskIds.forEach((id) => qc.removeQueries({ queryKey: workKeys.task(id) }));
}

/**
 * Marks the views that summarise tasks as out of date. Only views on screen
 * refetch now; the rest refetch when next opened. The project list (task
 * counts) only changes when tasks are added or removed.
 */
export function markTaskSummariesStale(
  qc: QueryClient,
  projectId: string,
  { countsChanged = false }: { countsChanged?: boolean } = {},
) {
  void qc.invalidateQueries({ queryKey: workKeys.insights(projectId) });
  void qc.invalidateQueries({ queryKey: workKeys.myFocus() });
  if (countsChanged) void qc.invalidateQueries({ queryKey: workKeys.projects() });
}
