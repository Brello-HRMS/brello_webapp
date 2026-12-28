import { useQuery } from '@tanstack/react-query';

import { getDepartments } from '../api/department';
import { ModuleCode } from '../../../enum/modules';
import { useModuleAccess } from '../../../hooks/useModuleAccess';
import { showToast } from '../../ToastFeature/ShowToast';

import type { ApiError } from '../../../types/common';
import type { UseQueryOptions } from '@tanstack/react-query';
import type { GetDepartmentsParams, GetDepartmentsResponse } from '../types/departmentType';

export const useDepartments = (
  params?: GetDepartmentsParams,
  options?: Omit<UseQueryOptions<GetDepartmentsResponse, Error>, 'queryKey' | 'queryFn'>,
) => {
  // Only ask when the signed-in role may view departments; otherwise the server answers 403.
  const { hasViewAccess } = useModuleAccess(ModuleCode.ORG_DEPARTMENTS);
  return useQuery({
    queryKey: ['departments', params],
    queryFn: async () => {
      try {
        const data = await getDepartments(params);
        return data;
      } catch (error) {
        const message = (error as ApiError)?.data?.message || 'Failed to fetch departments';
        showToast(message, 'error');
        throw error;
      }
    },
    placeholderData: (previousData) => previousData,
    ...options,
    enabled: (options?.enabled ?? true) && hasViewAccess,
  });
};
