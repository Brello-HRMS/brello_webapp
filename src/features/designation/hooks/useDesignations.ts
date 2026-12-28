import { useQuery } from '@tanstack/react-query';

import { getDesignations } from '../api/designation';
import { ModuleCode } from '../../../enum/modules';
import { useModuleAccess } from '../../../hooks/useModuleAccess';
import { showToast } from '../../ToastFeature/ShowToast';

import type { ApiError } from '../../../types/common';
import type { UseQueryOptions } from '@tanstack/react-query';
import type { GetDesignationsParams, GetDesignationsResponse } from '../types/designationType';

export const useDesignations = (
  params?: GetDesignationsParams,
  options?: Omit<UseQueryOptions<GetDesignationsResponse, Error>, 'queryKey' | 'queryFn'>,
) => {
  // Only ask when the signed-in role may view designations; otherwise the server answers 403.
  const { hasViewAccess } = useModuleAccess(ModuleCode.ORG_DESIGNATIONS);
  return useQuery({
    queryKey: ['designations', params],
    queryFn: async () => {
      try {
        const data = await getDesignations(params);
        return data;
      } catch (error) {
        const message = (error as ApiError)?.data?.message || 'Failed to fetch designations';
        showToast(message, 'error');
        throw error;
      }
    },
    placeholderData: (previousData) => previousData,
    ...options,
    enabled: (options?.enabled ?? true) && hasViewAccess,
  });
};
