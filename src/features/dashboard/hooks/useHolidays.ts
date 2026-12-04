import { useQuery } from '@tanstack/react-query';

import { getHolidays } from '../../../api/holidays';

import type { Holiday } from '../types/dashboardTypes';

export const useHolidays = () => {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth(); // 0-based

  const { data, isLoading, error } = useQuery({
    queryKey: ['dashboard', 'holidays', currentYear],
    queryFn: () => getHolidays(currentYear),
  });

  const parseLocalDate = (dateStr: string) => {
    const clean = dateStr.slice(0, 10);
    const [y, m, d] = clean.split('-').map(Number);
    return { year: y, month: m - 1, day: d };
  };

  const holidays: Holiday[] = (data?.all ?? [])
    .filter((h) => {
      const parsed = parseLocalDate(h.date);
      return parsed.year === currentYear && parsed.month === currentMonth;
    })
    .map((h) => ({
      id: h.id,
      name: h.name,
      dayOfWeek: h.day,
      date: parseLocalDate(h.date).day,
    }));

  return {
    holidays,
    loading: isLoading,
    error: error ? ((error as { message?: string }).message ?? 'Failed to load holidays') : null,
  };
};
