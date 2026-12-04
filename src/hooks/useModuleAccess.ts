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
const LEGACY_MODULE_ALIASES: Record<string, string[]> = {
  [ModuleCode.EMP_PROFILE_ADMIN]: ['EMP_PROFILE'],
  [ModuleCode.ATTENDANCE_DAILY]: ['ATT_DAILY'],
  [ModuleCode.ATTENDANCE_SETUP]: ['ATTENDANCE', 'ORG_ATTENDANCE'],
  [ModuleCode.LEAVE_BALANCE]: ['LEAVE_BALANCES'],
  [ModuleCode.LEAVE_HOLIDAYS]: ['HOLIDAY'],
  [ModuleCode.LEAVE_SETUP]: ['ORG_LEAVE'],
  [ModuleCode.PAYROLL_OVERVIEW]: ['PAY_LISTING', 'PAY_PROCESS', 'PAY_PAYSLIP'],
  [ModuleCode.PROJECT_CLIENTS]: ['PROJ_CLIENTS'],
  [ModuleCode.PROJECT_PROJECTS]: ['PROJ_PROJECTS'],
  [ModuleCode.BILLING_INVOICE]: ['BILLING_INVOICES'],
};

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

    const rawCodes = Array.isArray(moduleCode) ? moduleCode : [moduleCode];
    const codes = rawCodes.flatMap((c) => [c, ...(LEGACY_MODULE_ALIASES[c] ?? [])]) as string[];
    for (const item of data.data) {
      if (codes.includes(item.module_code) && item.action_code) {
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
