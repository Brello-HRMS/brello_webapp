import { useMutation, useQueryClient } from '@tanstack/react-query';

import { createProject, addTeamMembers, uploadProjectContract } from '../api/projectApi';
import { showToast } from '../../ToastFeature/ShowToast';

import type { CreateProjectParams } from '../types/projectType';
import type { ApiError } from '../../../types/common';

/**
 * Create a project under a client. Pass the client up front, or per call as
 * `client_id` (used by the "New project" button on the projects list).
 */
export const useCreateProject = (clientId?: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateProjectParams & { client_id?: string }) => {
      const { team, contracts, client_id, ...rest } = data;
      const targetClientId = client_id || clientId;
      if (!targetClientId) throw { message: 'Choose a client for this project' };
      const response = await createProject(targetClientId, rest);
      const project = response.data;

      if (team && team.length > 0) {
        await addTeamMembers(project.id, {
          members: team.map((member) => ({
            user_id: member.user_id,
            role: member.role,
            is_lead: member.is_lead,
          })),
        });
      }

      if (contracts && contracts.length > 0) {
        for (const contract of contracts) {
          if (contract.documentId) {
            await uploadProjectContract(project.id, {
              documentId: contract.documentId,
            });
          }
        }
      }

      return project;
    },
    onSuccess: (_project, variables) => {
      showToast('Project created', 'success');
      queryClient.invalidateQueries({ queryKey: ['projects', variables.client_id || clientId] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
    onError: (error: ApiError) => {
      const message = error?.message || 'Failed to create project';
      showToast(message, 'error');
    },
  });
};
