import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  completeWorkSprint,
  createWorkAutomation,
  createWorkCustomField,
  createWorkFilter,
  createWorkPage,
  createWorkSprint,
  createWorkStatus,
  deleteWorkAutomation,
  deleteWorkCustomField,
  deleteWorkFilter,
  updateWorkFilter,
  deleteWorkPage,
  deleteWorkSprint,
  deleteWorkStatus,
  getWorkInsights,
  listWorkAutomations,
  listWorkFilters,
  listWorkPages,
  listWorkSprints,
  startWorkSprint,
  updateWorkAutomation,
  updateWorkPage,
  updateWorkSprint,
  updateWorkStatus,
  type CreateWorkAutomationPayload,
  type CreateWorkFieldPayload,
  type CreateWorkSprintPayload,
  type CreateWorkStatusPayload,
  type UpdateWorkAutomationPayload,
  type UpdateWorkSprintPayload,
  type UpdateWorkStatusPayload,
} from '../api/workApi';
import { workKeys } from '../api/workQueryKeys';
import { toastWorkError } from '../utils/workErrors';
import { showToast } from '../../ToastFeature/ShowToast';

import type { WorkAutomationRule, WorkSpacePage } from '../types/workTypes';

// ─── Sprints ─────────────────────────────────────────────────────────────────

export const useWorkSprints = (projectId: string | undefined) =>
  useQuery({
    queryKey: workKeys.sprints(projectId ?? ''),
    queryFn: () => listWorkSprints(projectId as string),
    enabled: !!projectId,
  });

export const useCreateWorkSprint = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateWorkSprintPayload) => createWorkSprint(projectId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workKeys.sprints(projectId) });
    },
    onError: (error) => toastWorkError(error, 'Could not create the sprint.'),
  });
};

export const useStartWorkSprint = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (sprintId: string) => startWorkSprint(sprintId),
    onSuccess: (sprint) => {
      void queryClient.invalidateQueries({ queryKey: workKeys.sprints(projectId) });
      void queryClient.invalidateQueries({ queryKey: workKeys.insights(projectId) });
      showToast(`${sprint.name} started`, 'success');
    },
    onError: (error) => toastWorkError(error, 'Could not start the sprint.'),
  });
};

export const useCompleteWorkSprint = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (sprintId: string) => completeWorkSprint(sprintId),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: workKeys.sprints(projectId) });
      void queryClient.invalidateQueries({ queryKey: workKeys.board(projectId) });
      void queryClient.invalidateQueries({ queryKey: workKeys.insights(projectId) });
      const rolled =
        result.rolledOverCount > 0
          ? ` ${result.rolledOverCount} unfinished ${result.rolledOverCount === 1 ? 'task' : 'tasks'} moved to the backlog.`
          : '';
      showToast(`Sprint completed with ${result.completedPoints} points.${rolled}`, 'success');
    },
    onError: (error) => toastWorkError(error, 'Could not complete the sprint.'),
  });
};

export const useUpdateWorkSprint = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ sprintId, payload }: { sprintId: string; payload: UpdateWorkSprintPayload }) =>
      updateWorkSprint(sprintId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workKeys.sprints(projectId) });
      showToast('Sprint saved', 'success');
    },
    onError: (error) => toastWorkError(error, 'Could not save the sprint.'),
  });
};

export const useDeleteWorkSprint = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (sprintId: string) => deleteWorkSprint(sprintId),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: workKeys.sprints(projectId) });
      void queryClient.invalidateQueries({ queryKey: workKeys.board(projectId) });
      void queryClient.invalidateQueries({ queryKey: workKeys.insights(projectId) });
      const moved =
        result.movedToBacklogCount > 0
          ? ` ${result.movedToBacklogCount} ${result.movedToBacklogCount === 1 ? 'task' : 'tasks'} moved to the backlog.`
          : '';
      showToast(`Sprint deleted.${moved}`, 'success');
    },
    onError: (error) => toastWorkError(error, 'Could not delete the sprint.'),
  });
};

// ─── Docs ────────────────────────────────────────────────────────────────────

export const useWorkPages = (projectId: string | undefined) =>
  useQuery({
    queryKey: workKeys.pages(projectId ?? ''),
    queryFn: () => listWorkPages(projectId as string),
    enabled: !!projectId,
  });

export const useCreateWorkPage = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { title: string; content?: string; parent_page_id?: string | null }) =>
      createWorkPage(projectId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workKeys.pages(projectId) });
    },
    onError: (error) => toastWorkError(error, 'Could not create the page.'),
  });
};

export const useUpdateWorkPage = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      pageId,
      payload,
    }: {
      pageId: string;
      payload: { title?: string; content?: string; is_verified?: boolean };
    }) => updateWorkPage(pageId, payload),
    // Autosave runs often: patch the cached page instead of refetching every page
    onSuccess: (saved) => {
      queryClient.setQueryData<WorkSpacePage[]>(workKeys.pages(projectId), (pages) =>
        pages?.map((p) => (p.id === saved.id ? { ...p, ...saved } : p)),
      );
    },
    onError: (error) => toastWorkError(error, 'Could not save the page.'),
  });
};

/** Moves a page in the tree right away, and puts it back if the server refuses */
export const useMoveWorkPage = (projectId: string) => {
  const queryClient = useQueryClient();
  const key = workKeys.pages(projectId);
  return useMutation({
    mutationFn: ({
      pageId,
      move,
    }: {
      pageId: string;
      move: { parent_page_id: string | null; position: number };
    }) => updateWorkPage(pageId, move),
    onMutate: async ({ pageId, move }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<WorkSpacePage[]>(key);
      queryClient.setQueryData<WorkSpacePage[]>(key, (pages) =>
        pages?.map((p) => (p.id === pageId ? { ...p, ...move } : p)),
      );
      return { previous };
    },
    onError: (error, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
      toastWorkError(error, 'Could not move the page.');
    },
    onSuccess: (saved) => {
      queryClient.setQueryData<WorkSpacePage[]>(key, (pages) =>
        pages?.map((p) => (p.id === saved.id ? { ...p, ...saved } : p)),
      );
    },
  });
};

export const useDeleteWorkPage = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (pageId: string) => deleteWorkPage(pageId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workKeys.pages(projectId) });
      showToast('Page deleted', 'success');
    },
    onError: (error) => toastWorkError(error, 'Could not delete the page.'),
  });
};

// ─── Insights ────────────────────────────────────────────────────────────────

export const useWorkInsights = (projectId: string | undefined) =>
  useQuery({
    queryKey: workKeys.insights(projectId ?? ''),
    queryFn: () => getWorkInsights(projectId as string),
    enabled: !!projectId,
  });

// ─── Automations ─────────────────────────────────────────────────────────────

export const useWorkAutomations = (projectId: string | undefined) =>
  useQuery({
    queryKey: workKeys.automations(projectId ?? ''),
    queryFn: () => listWorkAutomations(projectId as string),
    enabled: !!projectId,
  });

export const useCreateWorkAutomation = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateWorkAutomationPayload) => createWorkAutomation(projectId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workKeys.automations(projectId) });
      showToast('Automation created', 'success');
    },
    onError: (error) => toastWorkError(error, 'Could not create the automation.'),
  });
};

export const useUpdateWorkAutomation = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ ruleId, payload }: { ruleId: string; payload: UpdateWorkAutomationPayload }) =>
      updateWorkAutomation(ruleId, payload),
    onMutate: async ({ ruleId, payload }) => {
      const key = workKeys.automations(projectId);
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<WorkAutomationRule[]>(key);
      queryClient.setQueryData<WorkAutomationRule[]>(key, (rules) =>
        rules?.map((r) => (r.id === ruleId ? { ...r, ...payload } : r)),
      );
      return { previous };
    },
    onError: (error, _vars, ctx) => {
      if (ctx?.previous) {
        queryClient.setQueryData(workKeys.automations(projectId), ctx.previous);
      }
      toastWorkError(error, 'Could not update the automation.');
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: workKeys.automations(projectId) });
    },
  });
};

export const useDeleteWorkAutomation = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ruleId: string) => deleteWorkAutomation(ruleId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workKeys.automations(projectId) });
    },
    onError: (error) => toastWorkError(error, 'Could not delete the automation.'),
  });
};

// ─── Saved filters ───────────────────────────────────────────────────────────

export const useWorkFilters = (projectId: string | undefined) =>
  useQuery({
    queryKey: workKeys.filters(projectId ?? ''),
    queryFn: () => listWorkFilters(projectId as string),
    enabled: !!projectId,
  });

export const useCreateWorkFilter = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { name: string; query: string; is_shared?: boolean }) =>
      createWorkFilter(projectId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workKeys.filters(projectId) });
      showToast('Filter saved', 'success');
    },
    onError: (error) => toastWorkError(error, 'Could not save the filter.'),
  });
};

export const useUpdateWorkFilter = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      filterId,
      ...payload
    }: {
      filterId: string;
      name?: string;
      is_shared?: boolean;
    }) => updateWorkFilter(filterId, payload),
    onSuccess: (filter) => {
      void queryClient.invalidateQueries({ queryKey: workKeys.filters(projectId) });
      showToast(
        filter.is_shared ? 'Filter shared with the project' : 'Filter is now private',
        'success',
      );
    },
    onError: (error) => toastWorkError(error, 'Could not update the filter.'),
  });
};

export const useDeleteWorkFilter = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (filterId: string) => deleteWorkFilter(filterId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workKeys.filters(projectId) });
    },
    onError: (error) => toastWorkError(error, 'Could not delete the filter.'),
  });
};

// ─── Workflow statuses & custom fields (both live in the board payload) ─────

export const useCreateWorkStatus = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateWorkStatusPayload) => createWorkStatus(projectId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workKeys.board(projectId) });
    },
    onError: (error) => toastWorkError(error, 'Could not add the status.'),
  });
};

export const useUpdateWorkStatus = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ statusId, payload }: { statusId: string; payload: UpdateWorkStatusPayload }) =>
      updateWorkStatus(statusId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workKeys.board(projectId) });
    },
    onError: (error) => toastWorkError(error, 'Could not update the status.'),
  });
};

export const useDeleteWorkStatus = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (statusId: string) => deleteWorkStatus(statusId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workKeys.board(projectId) });
    },
    onError: (error) => toastWorkError(error, 'Could not delete the status.'),
  });
};

export const useCreateWorkCustomField = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateWorkFieldPayload) => createWorkCustomField(projectId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workKeys.board(projectId) });
    },
    onError: (error) => toastWorkError(error, 'Could not add the field.'),
  });
};

export const useDeleteWorkCustomField = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (fieldId: string) => deleteWorkCustomField(fieldId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workKeys.board(projectId) });
    },
    onError: (error) => toastWorkError(error, 'Could not delete the field.'),
  });
};
