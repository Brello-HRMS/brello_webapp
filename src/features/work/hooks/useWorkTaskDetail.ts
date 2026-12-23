import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  addTaskAttachment,
  addWorkComment,
  addWorkTaskLink,
  deleteTaskAttachment,
  deleteWorkComment,
  deleteWorkTaskLink,
  deleteWorkTimeLog,
  getWorkTaskDetail,
  listTaskAttachments,
  listWorkLinks,
  listWorkTimeLogs,
  logWorkTime,
  updateWorkComment,
} from '../api/workApi';
import { workKeys } from '../api/workQueryKeys';
import { toastWorkError } from '../utils/workErrors';
import { showToast } from '../../ToastFeature/ShowToast';

import { markTaskSummariesStale } from './workCacheSync';

import type { QueryClient } from '@tanstack/react-query';
import type { WorkBoardResponse, WorkLinkType } from '../types/workTypes';

/** Sets one task's logged total on the cached board instead of refetching it */
const patchLoggedMinutes = (qc: QueryClient, projectId: string, taskId: string, minutes: number) =>
  qc.setQueryData<WorkBoardResponse>(workKeys.board(projectId), (board) =>
    board
      ? {
          ...board,
          tasks: board.tasks.map((t) => (t.id === taskId ? { ...t, logged_minutes: minutes } : t)),
        }
      : board,
  );

export const useWorkTaskDetail = (taskId: string | null) =>
  useQuery({
    queryKey: workKeys.task(taskId ?? ''),
    queryFn: () => getWorkTaskDetail(taskId as string),
    enabled: !!taskId,
    staleTime: 15 * 1000,
  });

export const useAddWorkComment = (taskId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { body: string; is_internal?: boolean }) =>
      addWorkComment(taskId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workKeys.task(taskId) });
    },
    onError: (error) => toastWorkError(error, 'Could not post the comment.'),
  });
};

/** Timesheet screens cache under these keys (src/features/project hooks) */
const invalidateTimesheets = (queryClient: QueryClient) => {
  void queryClient.invalidateQueries({ queryKey: ['timesheet-calendar'] });
  void queryClient.invalidateQueries({ queryKey: ['timesheet-dashboard'] });
};

export const useLogWorkTime = (taskId: string, projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { minutes: number; is_billable?: boolean; note?: string }) =>
      logWorkTime(taskId, payload),
    onSuccess: (result) => {
      // task() is a prefix of timeLogs(), so this refreshes the entry list too
      void queryClient.invalidateQueries({ queryKey: workKeys.task(taskId) });
      patchLoggedMinutes(queryClient, projectId, taskId, result.total_logged_minutes);
      markTaskSummariesStale(queryClient, projectId);
      if (result.timesheet_entry_id) {
        invalidateTimesheets(queryClient);
        showToast('Time logged and added to your timesheet as a draft', 'success');
      } else {
        showToast('Time logged', 'success');
      }
    },
    onError: (error) => toastWorkError(error, 'Could not log time.'),
  });
};

// ─── Attachments ─────────────────────────────────────────────────────────────

export const useTaskAttachments = (taskId: string | null) =>
  useQuery({
    queryKey: workKeys.attachments(taskId ?? ''),
    queryFn: () => listTaskAttachments(taskId as string),
    enabled: !!taskId,
  });

export const useAddTaskAttachment = (taskId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      file_name: string;
      file_url: string;
      mime_type?: string;
      file_size?: number;
    }) => addTaskAttachment(taskId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workKeys.attachments(taskId) });
    },
    onError: (error) => toastWorkError(error, 'Could not add the attachment.'),
  });
};

export const useDeleteTaskAttachment = (taskId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (attachmentId: string) => deleteTaskAttachment(attachmentId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workKeys.attachments(taskId) });
    },
    onError: (error) => toastWorkError(error, 'Could not remove the attachment.'),
  });
};

// ─── Links ───────────────────────────────────────────────────────────────────

export const useWorkLinks = (projectId: string | undefined) =>
  useQuery({
    queryKey: workKeys.links(projectId ?? ''),
    queryFn: () => listWorkLinks(projectId as string),
    enabled: !!projectId,
  });

export const useAddWorkTaskLink = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      taskId,
      targetTaskId,
      linkType,
    }: {
      taskId: string;
      targetTaskId: string;
      linkType: WorkLinkType;
    }) => addWorkTaskLink(taskId, { target_task_id: targetTaskId, link_type: linkType }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workKeys.links(projectId) });
    },
    onError: (error) => toastWorkError(error, 'Could not link the tasks.'),
  });
};

export const useDeleteWorkTaskLink = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (linkId: string) => deleteWorkTaskLink(linkId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workKeys.links(projectId) });
    },
    onError: (error) => toastWorkError(error, 'Could not remove the link.'),
  });
};

// ─── Comment maintenance (author only, enforced by the API) ─────────────────

export const useUpdateWorkComment = (taskId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ commentId, body }: { commentId: string; body: string }) =>
      updateWorkComment(commentId, { body }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workKeys.task(taskId) });
    },
    onError: (error) => toastWorkError(error, 'Could not save the comment.'),
  });
};

export const useDeleteWorkComment = (taskId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (commentId: string) => deleteWorkComment(commentId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workKeys.task(taskId) });
    },
    onError: (error) => toastWorkError(error, 'Could not delete the comment.'),
  });
};

// ─── Time entries ────────────────────────────────────────────────────────────

export const useWorkTimeLogs = (taskId: string | null) =>
  useQuery({
    queryKey: workKeys.timeLogs(taskId ?? ''),
    queryFn: () => listWorkTimeLogs(taskId as string),
    enabled: !!taskId,
  });

export const useDeleteWorkTimeLog = (taskId: string, projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (logId: string) => deleteWorkTimeLog(logId),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: workKeys.task(taskId) });
      patchLoggedMinutes(queryClient, projectId, taskId, result.total_logged_minutes);
      markTaskSummariesStale(queryClient, projectId);
      if (result.timesheet_entry_removed) invalidateTimesheets(queryClient);
    },
    onError: (error) => toastWorkError(error, 'Could not remove the time entry.'),
  });
};
