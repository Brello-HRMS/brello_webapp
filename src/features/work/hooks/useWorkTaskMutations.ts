import { useMutation, useQueryClient } from '@tanstack/react-query';

import {
  bulkDeleteWorkTasks,
  bulkUpdateWorkTasks,
  cloneWorkTask,
  createWorkTask,
  deleteWorkTask,
  restoreWorkTask,
  updateWorkTask,
  type CreateWorkTaskPayload,
  type UpdateWorkTaskPayload,
} from '../api/workApi';
import { workKeys } from '../api/workQueryKeys';
import { toastWorkError } from '../utils/workErrors';
import { showToast } from '../../ToastFeature/ShowToast';

import { markTaskSummariesStale, mergeTasksIntoBoard, removeTasksFromBoard } from './workCacheSync';

import type { QueryClient } from '@tanstack/react-query';
import type { WorkBoardResponse, WorkTaskDetailResponse } from '../types/workTypes';

export const useCreateWorkTask = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateWorkTaskPayload) => createWorkTask(projectId, payload),
    onSuccess: (task, payload) => {
      mergeTasksIntoBoard(queryClient, projectId, [task]);
      markTaskSummariesStale(queryClient, projectId, { countsChanged: true });
      if (payload.template_id) {
        // The server also created the template's sub-items
        void queryClient.invalidateQueries({ queryKey: workKeys.board(projectId) });
      }
      if (task.parent_task_id) {
        // A new sub-item shows in its parent, and automations may finish the parent
        void queryClient.invalidateQueries({ queryKey: workKeys.task(task.parent_task_id) });
        void queryClient.invalidateQueries({ queryKey: workKeys.board(projectId) });
      }
    },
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
      // The repeat rule is computed by the server (anchor, next date); it
      // arrives with the response instead of being guessed here.
      const { recurrence: _recurrence, ...optimistic } = payload;

      if (previousBoard) {
        queryClient.setQueryData<WorkBoardResponse>(boardKey, {
          ...previousBoard,
          tasks: previousBoard.tasks.map((t) =>
            t.id === taskId
              ? {
                  ...t,
                  ...optimistic,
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
            ...optimistic,
            custom_values: payload.custom_values
              ? { ...previousDetail.task.custom_values, ...payload.custom_values }
              : previousDetail.task.custom_values,
          },
        });
      }

      return { previousBoard, previousDetail };
    },
    onSuccess: (task, { taskId, payload }) => {
      // The server's copy includes anything automations changed on this task
      mergeTasksIntoBoard(queryClient, projectId, [task]);
      void queryClient.invalidateQueries({ queryKey: workKeys.task(taskId) });
      markTaskSummariesStale(queryClient, projectId);
      // Finishing a sub-item can make automations finish its parent too
      if (payload.status_id && task.parent_task_id) {
        void queryClient.invalidateQueries({ queryKey: workKeys.board(projectId) });
      }
    },
    onError: (error, { taskId }, context) => {
      if (context?.previousBoard) {
        queryClient.setQueryData(workKeys.board(projectId), context.previousBoard);
      }
      if (context?.previousDetail) {
        queryClient.setQueryData(workKeys.task(taskId), context.previousDetail);
      }
      void queryClient.invalidateQueries({ queryKey: workKeys.board(projectId) });
      void queryClient.invalidateQueries({ queryKey: workKeys.task(taskId) });
      toastWorkError(error, 'Could not update the task.');
    },
  });
};

/**
 * Restores a deleted task (and sub-items deleted with it) and puts them back
 * on the cached board. A plain function, so an Undo toast still works after
 * the component that deleted the task has unmounted.
 */
export async function restoreTaskAndSync(
  queryClient: QueryClient,
  projectId: string,
  taskId: string,
) {
  try {
    const result = await restoreWorkTask(projectId, taskId);
    mergeTasksIntoBoard(queryClient, projectId, [result.task, ...result.sub_items]);
    // Previews and comment counts come with the board
    void queryClient.invalidateQueries({ queryKey: workKeys.board(projectId) });
    markTaskSummariesStale(queryClient, projectId, { countsChanged: true });
    showToast(`${result.task.task_key} restored`, 'success');
  } catch (error) {
    toastWorkError(error, 'Could not restore the task.');
  }
}

/**
 * Deletes right away. With `undoable`, the success toast carries an Undo
 * button that restores the task, instead of asking for confirmation first.
 */
export const useDeleteWorkTask = (
  projectId: string,
  { undoable = false }: { undoable?: boolean } = {},
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (taskId: string) => deleteWorkTask(taskId),
    onSuccess: (_result, taskId) => {
      removeTasksFromBoard(queryClient, projectId, [taskId]);
      markTaskSummariesStale(queryClient, projectId, { countsChanged: true });
      showToast(
        'Task deleted',
        'success',
        undoable
          ? {
              label: 'Undo',
              onClick: () => void restoreTaskAndSync(queryClient, projectId, taskId),
            }
          : undefined,
      );
    },
    onError: (error) => toastWorkError(error, 'Could not delete the task.'),
  });
};

export const useCloneWorkTask = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (taskId: string) => cloneWorkTask(taskId),
    onSuccess: (task) => {
      mergeTasksIntoBoard(queryClient, projectId, [task]);
      markTaskSummariesStale(queryClient, projectId, { countsChanged: true });
      showToast(`Cloned as ${task.task_key}`, 'success');
    },
    onError: (error) => toastWorkError(error, 'Could not clone the task.'),
  });
};

interface BulkUpdateVars {
  taskIds: string[];
  payload: UpdateWorkTaskPayload;
}

/** One request for many tasks; the board is patched from the response */
export const useBulkUpdateWorkTasks = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ taskIds, payload }: BulkUpdateVars) =>
      bulkUpdateWorkTasks(projectId, taskIds, payload),
    onSuccess: (result, { payload }) => {
      mergeTasksIntoBoard(queryClient, projectId, result.updated);
      result.updated.forEach((t) =>
        queryClient.invalidateQueries({ queryKey: workKeys.task(t.id) }),
      );
      markTaskSummariesStale(queryClient, projectId);
      const touchedSubItems = result.updated.some((t) => t.parent_task_id);
      if (payload.status_id && touchedSubItems) {
        void queryClient.invalidateQueries({ queryKey: workKeys.board(projectId) });
      }
    },
    onError: (error) => {
      void queryClient.invalidateQueries({ queryKey: workKeys.board(projectId) });
      toastWorkError(error, 'Could not update the tasks.');
    },
  });
};

export const useBulkDeleteWorkTasks = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (taskIds: string[]) => bulkDeleteWorkTasks(projectId, taskIds),
    onSuccess: (_result, taskIds) => {
      removeTasksFromBoard(queryClient, projectId, taskIds);
      markTaskSummariesStale(queryClient, projectId, { countsChanged: true });
    },
    onError: (error) => {
      void queryClient.invalidateQueries({ queryKey: workKeys.board(projectId) });
      toastWorkError(error, 'Could not delete the tasks.');
    },
  });
};
