import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { checkModuleAccess } from '../api/moduleAccess';
import { ModuleCode, ActionCode } from '../enum/modules';
import { capitalize } from '../utils/stringUtils';

export type AccessMap = {
  [K in ActionCode as `has${Capitalize<K>}Access`]: boolean;
};

export type ModuleAccessResult = AccessMap & { isLoading: boolean };

// Single shared cache key — all module checks share one API call
export const PERMISSIONS_QUERY_KEY = ['permissions'] as const;

export const useModuleAccess = (moduleCode: ModuleCode | ModuleCode[]): ModuleAccessResult => {
  const { data, isPending } = useQuery({
    queryKey: PERMISSIONS_QUERY_KEY,
    queryFn: checkModuleAccess,
    placeholderData: (previousData) => previousData,
    staleTime: 5 * 60 * 1000,
  });

  return useMemo(() => {
    const accessMap = Object.values(ActionCode).reduce((acc, code) => {
      acc[`has${capitalize(code)}Access` as keyof AccessMap] = false;
      return acc;
    }, {} as AccessMap);

    if (!Array.isArray(data?.data)) return { ...accessMap, isLoading: isPending };

    const codes = Array.isArray(moduleCode) ? moduleCode : [moduleCode];
    for (const item of data.data) {
      if (codes.includes(item.module_code as ModuleCode) && item.action_code) {
        const normalizedAction =
          item.action_code.toLowerCase() === 'update' ? 'edit' : item.action_code.toLowerCase();
        const key = `has${capitalize(normalizedAction)}Access` as keyof AccessMap;
        if (key in accessMap) {
          accessMap[key] = true;
        }
      }
    }

    return { ...accessMap, isLoading: isPending };
  }, [moduleCode, data, isPending]);
};
