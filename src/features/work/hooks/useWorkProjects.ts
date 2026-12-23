import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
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
    onSuccess: () => {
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
