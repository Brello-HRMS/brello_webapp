import { useMutation, useQueryClient } from '@tanstack/react-query';

import { updatePolicy } from '../api/policy';
import { showToast } from '../../ToastFeature/ShowToast';

import type { ApiError } from '../../../types/common';
import type { UpdatePolicyParams } from '../types/policyType';

/** Pass `silent: true` when the caller shows its own success toast (e.g. with Undo). */
export const useUpdatePolicy = ({ silent = false }: { silent?: boolean } = {}) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, params }: { id: string; params: UpdatePolicyParams }) =>
      updatePolicy(id, params),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ['policies-grouped'] });
      queryClient.invalidateQueries({ queryKey: ['policy', id] });
      if (!silent) showToast('Policy updated', 'success');
    },
    onError: (error: ApiError) => {
      const message = error?.data?.message || 'Failed to update policy';
      showToast(message, 'error');
    },
  });
};
