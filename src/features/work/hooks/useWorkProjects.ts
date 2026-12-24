import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useDebounce } from '../../../hooks/useDebounce';
import {
  checkWorkProjectKey,
  createWorkProject,
  deleteWorkProject,
  getMyFocus,
  listWorkClientProjects,
  listWorkProjects,
  updateWorkProject,
  type CreateWorkProjectPayload,
  type UpdateWorkProjectPayload,
} from '../api/workApi';
import { workKeys } from '../api/workQueryKeys';
import { toastWorkError } from '../utils/workErrors';
import { showToast } from '../../ToastFeature/ShowToast';

export const useWorkProjects = () =>
  useQuery({
    queryKey: workKeys.projects(),
    queryFn: listWorkProjects,
    staleTime: 60 * 1000,
  });

/** Client projects for the "Log time to timesheet" link in project settings */
export const useWorkClientProjects = (enabled = true) =>
  useQuery({
    queryKey: workKeys.clientProjects(),
    queryFn: listWorkClientProjects,
    staleTime: 5 * 60 * 1000,
    enabled,
  });

export const useMyFocus = () =>
  useQuery({
    queryKey: workKeys.myFocus(),
    queryFn: getMyFocus,
    staleTime: 30 * 1000,
  });

export const useCreateWorkProject = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateWorkProjectPayload) => createWorkProject(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workKeys.projects() });
    },
    onError: (error) => toastWorkError(error, 'Could not create the project.'),
  });
};

export const useUpdateWorkProject = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateWorkProjectPayload) => updateWorkProject(projectId, payload),
    onSuccess: (_project, payload) => {
      if (payload.key_prefix) {
        // Every task key changed: refetch anything that shows one
        void queryClient.invalidateQueries({ queryKey: workKeys.all });
        showToast(`Task keys now start with ${payload.key_prefix}`, 'success');
        return;
      }
      void queryClient.invalidateQueries({ queryKey: workKeys.projects() });
      void queryClient.invalidateQueries({ queryKey: workKeys.board(projectId) });
      showToast('Project saved', 'success');
    },
    onError: (error) => toastWorkError(error, 'Could not save the project.'),
  });
};

export const useDeleteWorkProject = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (projectId: string) => deleteWorkProject(projectId),
    onSuccess: (_res, projectId) => {
      queryClient.removeQueries({ queryKey: workKeys.board(projectId) });
      void queryClient.invalidateQueries({ queryKey: workKeys.projects() });
      void queryClient.invalidateQueries({ queryKey: workKeys.myFocus() });
      showToast('Project deleted', 'success');
    },
    onError: (error) => toastWorkError(error, 'Could not delete the project.'),
  });
};

const KEY_FORMAT = /^[A-Z][A-Z0-9]{1,9}$/;

/**
 * Checks, a moment after typing stops, whether a project key is free.
 * `projectId` leaves that project's own key out (for renames).
 */
export const useWorkKeyCheck = (rawKey: string, projectId?: string, enabled = true) => {
  const key = useDebounce(rawKey.trim().toUpperCase(), 300);
  const query = useQuery({
    queryKey: workKeys.keyCheck(key, projectId),
    queryFn: () => checkWorkProjectKey(key, projectId),
    enabled: enabled && KEY_FORMAT.test(key),
    staleTime: 10_000,
  });
  // Only trust a result for what is typed right now
  const current = rawKey.trim().toUpperCase() === key ? query.data : undefined;
  return { check: current, isChecking: query.isFetching || rawKey.trim().toUpperCase() !== key };
};
