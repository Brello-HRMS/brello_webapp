/** Shared display helpers for attendance screens. */

const STATUS_LABELS: Record<string, string> = {
  PRESENT: 'Present',
  LATE: 'Late',
  HALF_DAY: 'Half day',
  'HALF-DAY': 'Half day',
  ABSENT: 'Absent',
  ON_LEAVE: 'On leave',
  HOLIDAY: 'Holiday',
  WEEKLY_OFF: 'Weekly off',
  MISSED_CHECKOUT: 'Missed checkout',
  OVERTIME: 'Overtime',
  PENDING_APPROVAL: 'Pending',
  NOT_CHECKED_IN: 'Not checked in',
};

export const formatAttendanceStatus = (status?: string | null): string => {
  if (!status) return '—';
  const key = status.toUpperCase();
  if (STATUS_LABELS[key]) return STATUS_LABELS[key];
  const text = status.toLowerCase().replace(/_/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
};

export const formatAttendanceMode = (mode?: string | null): string => {
  if (!mode) return '—';
  if (mode === 'OFFICE_IN') return 'Office';
  if (mode === 'REMOTE_IN') return 'Remote';
  return formatAttendanceStatus(mode);
};

/** "09:05 AM" / "9:05 pm" / "09:05" → "09:05" (24h). Returns '' when it can't parse. */
export const to24h = (time?: string | null): string => {
  if (!time) return '';
  const match = time.trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp][Mm])?$/);
  if (!match) return '';
  let hours = Number(match[1]);
  const minutes = match[2];
  const meridiem = match[3]?.toUpperCase();
  if (meridiem === 'PM' && hours < 12) hours += 12;
  if (meridiem === 'AM' && hours === 12) hours = 0;
  if (hours > 23) return '';
  return `${String(hours).padStart(2, '0')}:${minutes}`;
};

export const timeToMinutes = (time: string): number => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};

/** Hours between two HH:mm times; an end before the start is read as the next day. */
export const hoursBetween = (start: string, end: string): number => {
  if (!start || !end) return 0;
  let diff = timeToMinutes(end) - timeToMinutes(start);
  if (diff <= 0) diff += 24 * 60;
  return Math.round((diff / 60) * 100) / 100;
};

export const getLocalIsoDate = (date = new Date()): string => {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};
