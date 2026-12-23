import { useMutation, useQueryClient } from '@tanstack/react-query';

import {
  cloneWorkTask,
  createWorkTask,
  deleteWorkTask,
  updateWorkTask,
  type CreateWorkTaskPayload,
  type UpdateWorkTaskPayload,
} from '../api/workApi';
import { workKeys } from '../api/workQueryKeys';
import { toastWorkError } from '../utils/workErrors';
import { showToast } from '../../ToastFeature/ShowToast';

import type { WorkBoardResponse, WorkTaskDetailResponse } from '../types/workTypes';

/** Invalidate every cache that renders task data for a project. */
const useInvalidateProjectTasks = () => {
  const queryClient = useQueryClient();
  return (projectId: string, taskId?: string) => {
    void queryClient.invalidateQueries({ queryKey: workKeys.board(projectId) });
    void queryClient.invalidateQueries({ queryKey: workKeys.insights(projectId) });
    void queryClient.invalidateQueries({ queryKey: workKeys.myFocus() });
    void queryClient.invalidateQueries({ queryKey: workKeys.projects() });
    if (taskId) void queryClient.invalidateQueries({ queryKey: workKeys.task(taskId) });
  };
};

export const useCreateWorkTask = (projectId: string) => {
  const invalidate = useInvalidateProjectTasks();
  return useMutation({
    mutationFn: (payload: CreateWorkTaskPayload) => createWorkTask(projectId, payload),
    onSuccess: (task) => invalidate(projectId, task.parent_task_id ?? undefined),
    onError: (error) => toastWorkError(error, 'Could not create the task.'),
  });
};

interface UpdateTaskVars {
  taskId: string;
  payload: UpdateWorkTaskPayload;
}

/**
 * Optimistically patches the board + task-detail caches so drag-and-drop and
 * inline edits feel instant, then rolls back if the server rejects the change
 * (e.g. a workflow transition rule or a required resolution).
 */
export const useUpdateWorkTask = (projectId: string) => {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateProjectTasks();

  return useMutation({
    mutationFn: ({ taskId, payload }: UpdateTaskVars) => updateWorkTask(taskId, payload),
    onMutate: async ({ taskId, payload }) => {
      const boardKey = workKeys.board(projectId);
      const taskKey = workKeys.task(taskId);
      await Promise.all([
        queryClient.cancelQueries({ queryKey: boardKey }),
        queryClient.cancelQueries({ queryKey: taskKey }),
      ]);

      const previousBoard = queryClient.getQueryData<WorkBoardResponse>(boardKey);
      const previousDetail = queryClient.getQueryData<WorkTaskDetailResponse>(taskKey);

      if (previousBoard) {
        queryClient.setQueryData<WorkBoardResponse>(boardKey, {
          ...previousBoard,
          tasks: previousBoard.tasks.map((t) =>
            t.id === taskId
              ? {
                  ...t,
                  ...payload,
                  custom_values: payload.custom_values
                    ? { ...t.custom_values, ...payload.custom_values }
                    : t.custom_values,
                }
              : t,
          ),
        });
      }
      if (previousDetail) {
        queryClient.setQueryData<WorkTaskDetailResponse>(taskKey, {
          ...previousDetail,
          task: {
            ...previousDetail.task,
            ...payload,
            custom_values: payload.custom_values
              ? { ...previousDetail.task.custom_values, ...payload.custom_values }
              : previousDetail.task.custom_values,
          },
        });
      }

      return { previousBoard, previousDetail };
    },
    onError: (error, { taskId }, context) => {
      if (context?.previousBoard) {
        queryClient.setQueryData(workKeys.board(projectId), context.previousBoard);
      }
      if (context?.previousDetail) {
        queryClient.setQueryData(workKeys.task(taskId), context.previousDetail);
      }
      toastWorkError(error, 'Could not update the task.');
    },
    onSettled: (_data, _error, { taskId }) => invalidate(projectId, taskId),
  });
};

export const useDeleteWorkTask = (projectId: string) => {
  const invalidate = useInvalidateProjectTasks();
  return useMutation({
    mutationFn: (taskId: string) => deleteWorkTask(taskId),
    onSuccess: () => {
      invalidate(projectId);
      showToast('Task deleted', 'success');
    },
    onError: (error) => toastWorkError(error, 'Could not delete the task.'),
  });
};

export const useCloneWorkTask = (projectId: string) => {
  const invalidate = useInvalidateProjectTasks();
  return useMutation({
    mutationFn: (taskId: string) => cloneWorkTask(taskId),
    onSuccess: (task) => {
      invalidate(projectId);
      showToast(`Cloned as ${task.task_key}`, 'success');
    },
    onError: (error) => toastWorkError(error, 'Could not clone the task.'),
  });
};
