import { useQuery } from '@tanstack/react-query';

import { ModuleCode } from '../../../enum/modules';
import { useModuleAccess } from '../../../hooks/useModuleAccess';
import { getAdminDailyPreview, type AdminDailyPreviewResponse } from '../../../api/attendance';
import { todayLocalDate } from '../../../utils/timeUtils';

import type { ApiError } from '../../../types/common';

export const useDailyAttendanceReport = () => {
  // Roles without daily-attendance access would only get a 403.
  const { hasViewAccess } = useModuleAccess(ModuleCode.ATTENDANCE_DAILY);
  return useQuery<AdminDailyPreviewResponse | null>({
    enabled: hasViewAccess,
    queryKey: ['admin-daily-preview', todayLocalDate()],
    queryFn: async () => {
      try {
        const res = await getAdminDailyPreview(todayLocalDate());
        return res;
      } catch (error: unknown) {
        // If 403 Forbidden, gracefully return null
        if ((error as ApiError).response?.data?.statusCode === 403) {
          return null;
        }
        throw error;
      }
    },
    // Don't retry 403s
    retry: (failureCount, error: unknown) => {
      if ((error as ApiError).response?.data?.statusCode === 403) return false;
      return failureCount < 3;
    },
    refetchInterval: 5 * 60 * 1000, // refresh every 5 mins
  });
};
