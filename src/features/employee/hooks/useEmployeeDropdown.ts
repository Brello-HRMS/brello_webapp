import { useQuery } from '@tanstack/react-query';

import { ModuleCode } from '../../../enum/modules';
import { useModuleAccess } from '../../../hooks/useModuleAccess';
import { getEmployeeDropdown } from '../api/employee';

export const useEmployeeDropdown = () => {
  // The list needs user-management access; other roles would get a 403.
  const { hasViewAccess } = useModuleAccess(ModuleCode.ACCESS_USERS);
  return useQuery({
    enabled: hasViewAccess,
    queryKey: ['employee-dropdown'],
    queryFn: async () => {
      const response = await getEmployeeDropdown();
      return response;
    },
  });
};
