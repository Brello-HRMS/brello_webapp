import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  addWorkTaskWatcher,
  createWorkTemplate,
  deleteWorkTemplate,
  listWorkTemplates,
  removeWorkTaskWatcher,
  saveWorkTaskAsTemplate,
  unwatchWorkTask,
  updateWorkTemplate,
  watchWorkTask,
  type WorkTemplatePayload,
  type WorkWatchersResponse,
} from '../api/workApi';
import { workKeys } from '../api/workQueryKeys';
import { toastWorkError } from '../utils/workErrors';
import { showToast } from '../../ToastFeature/ShowToast';

import type { QueryClient } from '@tanstack/react-query';
import type { WorkBoardResponse, WorkTaskDetailResponse } from '../types/workTypes';

/** Writes a task's new watcher list into the board and task-detail caches. */
export const patchWatchers = (
  qc: QueryClient,
  projectId: string,
  { task_id, watcher_ids }: WorkWatchersResponse,
) => {
  qc.setQueryData<WorkBoardResponse>(workKeys.board(projectId), (board) =>
    board
      ? {
          ...board,
          tasks: board.tasks.map((t) => (t.id === task_id ? { ...t, watcher_ids } : t)),
        }
      : board,
  );
  qc.setQueryData<WorkTaskDetailResponse>(workKeys.task(task_id), (detail) =>
    detail ? { ...detail, task: { ...detail.task, watcher_ids } } : detail,
  );
};

type WatchAction =
  | { kind: 'watch' }
  | { kind: 'unwatch' }
  | { kind: 'add'; userId: string }
  | { kind: 'remove'; userId: string };

/** Watch / unwatch yourself, or add / remove someone else, on one task. */
export const useTaskWatchers = (taskId: string, projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (action: WatchAction) => {
      switch (action.kind) {
        case 'watch':
          return watchWorkTask(taskId);
        case 'unwatch':
          return unwatchWorkTask(taskId);
        case 'add':
          return addWorkTaskWatcher(taskId, action.userId);
        default:
          return removeWorkTaskWatcher(taskId, action.userId);
      }
    },
    onSuccess: (res) => patchWatchers(queryClient, projectId, res),
    onError: (error) => toastWorkError(error, 'Could not update watchers.'),
  });
};

// ─── Templates ───────────────────────────────────────────────────────────────

export const useWorkTemplates = (projectId: string | undefined) =>
  useQuery({
    queryKey: workKeys.templates(projectId ?? ''),
    queryFn: () => listWorkTemplates(projectId as string),
    enabled: !!projectId,
    staleTime: 60 * 1000,
  });

export const useCreateWorkTemplate = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: WorkTemplatePayload & { name: string; title: string }) =>
      createWorkTemplate(projectId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workKeys.templates(projectId) });
      showToast('Template saved', 'success');
    },
    onError: (error) => toastWorkError(error, 'Could not save the template.'),
  });
};

export const useSaveTaskAsTemplate = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ taskId, name }: { taskId: string; name: string }) =>
      saveWorkTaskAsTemplate(taskId, name),
    onSuccess: (template) => {
      void queryClient.invalidateQueries({ queryKey: workKeys.templates(projectId) });
      showToast(`Saved as template "${template.name}"`, 'success');
    },
    onError: (error) => toastWorkError(error, 'Could not save the template.'),
  });
};

export const useUpdateWorkTemplate = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ templateId, ...payload }: WorkTemplatePayload & { templateId: string }) =>
      updateWorkTemplate(templateId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workKeys.templates(projectId) });
      showToast('Template updated', 'success');
    },
    onError: (error) => toastWorkError(error, 'Could not update the template.'),
  });
};

export const useDeleteWorkTemplate = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (templateId: string) => deleteWorkTemplate(templateId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workKeys.templates(projectId) });
    },
    onError: (error) => toastWorkError(error, 'Could not delete the template.'),
  });
};
