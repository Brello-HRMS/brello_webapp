import type { HolidayType } from '../types';

export const HOLIDAY_TYPE_OPTIONS: { value: HolidayType; label: string }[] = [
  { value: 'PUBLIC', label: 'Public holiday' },
  { value: 'OPTIONAL', label: 'Optional holiday' },
  { value: 'COMPANY', label: 'Company holiday' },
];

export const HOLIDAY_TYPE_LABELS: Record<string, string> = {
  PUBLIC: 'Public',
  OPTIONAL: 'Optional',
  COMPANY: 'Company',
};

/**
 * The API still stores a hex colour per holiday; we derive it from the type so
 * admins don't have to pick one. Screens colour holidays by type via CSS classes.
 */
export const HOLIDAY_TYPE_COLORS: Record<HolidayType, string> = {
  PUBLIC: '#60A5FA',
  OPTIONAL: '#FFC107',
  COMPANY: '#A78BFA',
};

export const defaultCalendarName = (year: number | string) => `Holidays ${year}`;
