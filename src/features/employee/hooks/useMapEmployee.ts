import { useMutation, useQueryClient } from '@tanstack/react-query';

import { mapUsers, unmapUsers } from '../api/employee';
import { showToast } from '../../ToastFeature/ShowToast';

import type { ApiError } from '../../../types/common';
import type { UseMutationOptions } from '@tanstack/react-query';
import type { MapMultipleUsersPayload } from '../types/employeeType';

export const useMapEmployee = (
  options?: Omit<UseMutationOptions<void, Error, MapMultipleUsersPayload>, 'mutationFn'>,
) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: MapMultipleUsersPayload) => {
      try {
        // The API only fills an empty department/designation, so a move is remove-then-add
        const moving = new Set(payload.moveUserIds ?? []);
        await Promise.all(
          [...moving].map((userId) =>
            unmapUsers({
              userId,
              unmapDepartment: !!payload.departmentId,
              unmapDesignation: !!payload.designationId,
            }),
          ),
        );
        await Promise.all(
          payload.userIds.map((userId) =>
            mapUsers({
              userId,
              departmentId: payload.departmentId,
              designationId: payload.designationId,
            }),
          ),
        );
        showToast(
          payload.userIds.length === 1
            ? 'Employee added'
            : `${payload.userIds.length} employees added`,
          'success',
        );
      } catch (error) {
        const message = (error as ApiError)?.data?.message || 'Failed to add employees';
        showToast(message, 'error');
        throw error;
      }
    },
    onSuccess: (...args) => {
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      if (options?.onSuccess) {
        options.onSuccess(...args);
      }
    },
    ...options,
  });
};
