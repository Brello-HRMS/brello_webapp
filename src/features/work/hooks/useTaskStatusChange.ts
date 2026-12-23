import { useCallback, useState } from 'react';

import { showToast } from '../../ToastFeature/ShowToast';
import { isTransitionAllowed } from '../components/board/boardModel';

import { useUpdateWorkTask } from './useWorkTaskMutations';

import type { UpdateWorkTaskPayload } from '../api/workApi';
import type { WorkTask, WorkWorkflowStatus } from '../types/workTypes';

interface PendingResolution {
  task: WorkTask;
  status: WorkWorkflowStatus;
  extra: UpdateWorkTaskPayload;
}

/**
 * Applies a status change the way the server will judge it:
 * blocks disallowed transitions up-front and asks for a resolution when the
 * target status requires one. Used by the board, list and task drawer.
 */
export const useTaskStatusChange = (
  projectId: string,
  statusById: Map<string, WorkWorkflowStatus>,
) => {
  const updateTask = useUpdateWorkTask(projectId);
  const [pending, setPending] = useState<PendingResolution | null>(null);

  const changeStatus = useCallback(
    (task: WorkTask, statusId: string, extra: UpdateWorkTaskPayload = {}) => {
      const from = statusById.get(task.status_id);
      const to = statusById.get(statusId);
      if (!to) return;

      if (statusId !== task.status_id && !isTransitionAllowed(from, statusId)) {
        showToast(`Workflow does not allow "${from?.name}" → "${to.name}".`, 'warning');
        return;
      }
      if (statusId !== task.status_id && to.require_resolution && !task.resolution) {
        setPending({ task, status: to, extra });
        return;
      }
      // Leaving a done status clears the resolution so the task reads as open again
      const reopening = to.category !== 'DONE' && task.resolution && from?.category === 'DONE';
      updateTask.mutate({
        taskId: task.id,
        payload: {
          ...extra,
          status_id: statusId,
          ...(reopening ? { resolution: null } : {}),
        },
      });
    },
    [statusById, updateTask],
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
    updateTask,
    resolutionPrompt: {
      isOpen: !!pending,
      taskKey: pending?.task.task_key ?? '',
      statusName: pending?.status.name ?? '',
      onCancel: () => setPending(null),
      onConfirm: resolve,
    },
  };
};
