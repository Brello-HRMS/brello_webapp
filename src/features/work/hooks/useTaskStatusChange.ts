import { useCallback, useState } from 'react';

import { showToast } from '../../ToastFeature/ShowToast';
import { isTransitionAllowed } from '../components/board/boardModel';

import { useUpdateWorkTask } from './useWorkTaskMutations';
import { useWorkBlockers } from './useWorkBlockers';

import type { UpdateWorkTaskPayload } from '../api/workApi';
import type { WorkTask, WorkWorkflowStatus } from '../types/workTypes';

interface PendingBlocked {
  task: WorkTask;
  status: WorkWorkflowStatus;
  extra: UpdateWorkTaskPayload;
  blockers: WorkTask[];
}

/** Resolution given silently when a task simply moves to a status that needs one */
export const DEFAULT_RESOLUTION = 'Done';

interface PendingResolution {
  task: WorkTask;
  status: WorkWorkflowStatus;
  extra: UpdateWorkTaskPayload;
}

/**
 * Applies a status change the way the server will judge it: blocks disallowed
 * transitions up-front, and fills in the "Done" resolution when the target
 * status requires one. A different resolution (Won't do, Duplicate…) is only
 * asked for through `promptResolution`. Used by the board, list and drawer.
 */
export const useTaskStatusChange = (
  projectId: string,
  statusById: Map<string, WorkWorkflowStatus>,
) => {
  const updateTask = useUpdateWorkTask(projectId);
  const blockersByTask = useWorkBlockers(projectId);
  const [pending, setPending] = useState<PendingResolution | null>(null);
  const [blocked, setBlocked] = useState<PendingBlocked | null>(null);

  const applyStatus = useCallback(
    (task: WorkTask, statusId: string, extra: UpdateWorkTaskPayload, skipBlockedCheck: boolean) => {
      const from = statusById.get(task.status_id);
      const to = statusById.get(statusId);
      if (!to) return;

      if (statusId !== task.status_id && !isTransitionAllowed(from, statusId)) {
        showToast(`Workflow does not allow "${from?.name}" → "${to.name}".`, 'warning');
        return;
      }
      // Closing a task that open tasks still block needs a second look
      const blockers = blockersByTask.get(task.id) ?? [];
      if (
        !skipBlockedCheck &&
        blockers.length > 0 &&
        to.category === 'DONE' &&
        from?.category !== 'DONE'
      ) {
        setBlocked({ task, status: to, extra, blockers });
        return;
      }
      const needsResolution =
        statusId !== task.status_id && to.require_resolution && !task.resolution;
      // Leaving a done status clears the resolution so the task reads as open again
      const reopening = to.category !== 'DONE' && task.resolution && from?.category === 'DONE';
      updateTask.mutate({
        taskId: task.id,
        payload: {
          ...extra,
          status_id: statusId,
          ...(needsResolution && !extra.resolution ? { resolution: DEFAULT_RESOLUTION } : {}),
          ...(reopening ? { resolution: null } : {}),
        },
      });
    },
    [statusById, updateTask, blockersByTask],
  );

  const changeStatus = useCallback(
    (task: WorkTask, statusId: string, extra: UpdateWorkTaskPayload = {}) =>
      applyStatus(task, statusId, extra, false),
    [applyStatus],
  );

  /** Asks how the task was resolved (Won't do, Duplicate…) before moving it to `statusId` */
  const promptResolution = useCallback(
    (task: WorkTask, statusId: string) => {
      const from = statusById.get(task.status_id);
      const to = statusById.get(statusId);
      if (!to) return;
      if (statusId !== task.status_id && !isTransitionAllowed(from, statusId)) {
        showToast(`Workflow does not allow "${from?.name}" → "${to.name}".`, 'warning');
        return;
      }
      setPending({ task, status: to, extra: {} });
    },
    [statusById],
  );

  const resolve = useCallback(
    (resolution: string) => {
      if (!pending) return;
      updateTask.mutate({
        taskId: pending.task.id,
        payload: { ...pending.extra, status_id: pending.status.id, resolution },
      });
      setPending(null);
    },
    [pending, updateTask],
  );

  return {
    changeStatus,
    promptResolution,
    updateTask,
    resolutionPrompt: {
      isOpen: !!pending,
      taskKey: pending?.task.task_key ?? '',
      statusName: pending?.status.name ?? '',
      onCancel: () => setPending(null),
      onConfirm: resolve,
    },
    blockedPrompt: {
      isOpen: !!blocked,
      taskKey: blocked?.task.task_key ?? '',
      statusName: blocked?.status.name ?? '',
      blockers: blocked?.blockers ?? [],
      onCancel: () => setBlocked(null),
      onConfirm: () => {
        if (!blocked) return;
        setBlocked(null);
        // Continue normally (the resolution prompt may still follow)
        applyStatus(blocked.task, blocked.status.id, blocked.extra, true);
      },
    },
  };
};
