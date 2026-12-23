import { useMutation, useQueryClient } from '@tanstack/react-query';

import { updateEmploymentDetails } from '../../employee/api/employee';
import { showToast } from '../../ToastFeature/ShowToast';

import type { ApiError } from '../../../types/common';

/** Sets an employee's reporting manager and refreshes the org chart. */
export const useChangeManager = () => {
  const queryClient = useQueryClient();
  return useMutation({
    // managerId null removes the reporting manager
    mutationFn: ({ employeeId, managerId }: { employeeId: string; managerId: string | null }) =>
      updateEmploymentDetails(employeeId, { reportsTo: managerId }),
    onSuccess: (_data, { employeeId }) => {
      void queryClient.invalidateQueries({ queryKey: ['hierarchy'] });
      void queryClient.invalidateQueries({ queryKey: ['employee', employeeId] });
      void queryClient.invalidateQueries({ queryKey: ['employees'] });
      showToast('Reporting manager updated', 'success');
    },
    onError: (error: ApiError) => {
      showToast(error?.data?.message || "Couldn't change the reporting manager", 'error');
    },
  });
};
