import { useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  getWorkCustomizationUsage,
  getWorkPreferences,
  saveWorkPreferences,
  updateWorkCustomization,
  type WorkCustomizationPayload,
} from '../api/workApi';
import { workKeys } from '../api/workQueryKeys';
import { toastWorkError } from '../utils/workErrors';
import { showToast } from '../../ToastFeature/ShowToast';

import type { WorkBoardResponse, WorkUserPrefs } from '../types/workTypes';

/** Saves project-wide types, priorities and tabs. */
export const useUpdateWorkCustomization = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: WorkCustomizationPayload) => updateWorkCustomization(projectId, payload),
    onSuccess: (res) => {
      queryClient.setQueryData<WorkBoardResponse>(workKeys.board(projectId), (board) =>
        board ? { ...board, project: res.project } : board,
      );
      const moved = Object.keys(res.moved_types).length + Object.keys(res.moved_priorities).length;
      // Tasks changed type or priority on the server
      if (moved) void queryClient.invalidateQueries({ queryKey: workKeys.all });
      else void queryClient.invalidateQueries({ queryKey: workKeys.projects() });
      void queryClient.invalidateQueries({ queryKey: workKeys.customizationUsage(projectId) });
      showToast('Saved', 'success');
    },
    onError: (error) => toastWorkError(error, 'Could not save the changes.'),
  });
};

export const useWorkCustomizationUsage = (projectId: string) =>
  useQuery({
    queryKey: workKeys.customizationUsage(projectId),
    queryFn: () => getWorkCustomizationUsage(projectId),
    staleTime: 30 * 1000,
  });

type PrefsPatch = { [K in keyof WorkUserPrefs]?: WorkUserPrefs[K] | null };

/**
 * One person's layout for a project, stored on the server so it follows them
 * across devices. `update` applies at once and saves in the background.
 */
export const useWorkPreferences = (projectId: string) => {
  const queryClient = useQueryClient();
  const key = workKeys.preferences(projectId);
  const query = useQuery({
    queryKey: key,
    queryFn: () => getWorkPreferences(projectId),
    enabled: !!projectId,
    staleTime: 5 * 60 * 1000,
  });

  const mutation = useMutation({
    mutationFn: (patch: PrefsPatch) => saveWorkPreferences(projectId, patch),
    onMutate: async (patch) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<WorkUserPrefs>(key);
      queryClient.setQueryData<WorkUserPrefs>(key, (current) => {
        const next: Record<string, unknown> = { ...current };
        for (const [k, v] of Object.entries(patch)) {
          if (v === null) delete next[k];
          else if (v !== undefined) next[k] = v;
        }
        return next as WorkUserPrefs;
      });
      return { previous };
    },
    onError: (error, _patch, context) => {
      queryClient.setQueryData(key, context?.previous);
      toastWorkError(error, 'Could not save your layout.');
    },
  });

  const { mutate } = mutation;
  const update = useCallback((patch: PrefsPatch) => mutate(patch), [mutate]);

  return { prefs: query.data, isLoaded: query.isSuccess || query.isError, update };
};
