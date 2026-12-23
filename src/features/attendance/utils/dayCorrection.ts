import type { DayCorrectionPayload, DayCorrectionType } from '../api/attendanceApi';

/** History row fields "Fix this day" needs (newer fields are optional for older servers). */
export interface FixableDay {
  date: string;
  attendance_status: string;
  check_in?: string | null;
  check_out?: string | null;
  check_in_at?: string | null;
  check_out_at?: string | null;
  shift_start_time?: string | null;
  shift_end_time?: string | null;
  auto_checkout_session_id?: string | null;
  auto_checkout_at?: string | null;
}

/** Statuses an employee can ask to fix (besides any auto-checked-out day). */
const FIXABLE_STATUSES = new Set(['ABSENT', 'LATE', 'HALF_DAY', 'MISSED_CHECKOUT']);

export const CORRECTION_TYPE_LABELS: Record<DayCorrectionType | 'AUTO_CHECKOUT', string> = {
  AUTO_CHECKOUT: 'Auto check-out',
  MISSED_CHECK_IN: 'Missed check-in',
  MISSED_CHECK_OUT: 'Missed check-out',
  WRONG_TIME: 'Wrong time',
  ABSENT: 'Marked absent',
};

const pad = (n: number) => String(n).padStart(2, '0');

export const localDateString = (d: Date = new Date()): string =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** ISO instant → local "HH:mm". */
export const isoToTime = (iso?: string | null): string | null => {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** "09:05 AM" → "09:05" (the history API's display format). */
export const twelveHourToTime = (value?: string | null): string | null => {
  const m = value?.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return null;
  let h = Number(m[1]) % 12;
  if (m[3].toUpperCase() === 'PM') h += 12;
  return `${pad(h)}:${m[2]}`;
};

const shortTime = (value?: string | null): string | null =>
  value && /^\d{2}:\d{2}/.test(value) ? value.slice(0, 5) : null;

/** Local date + "HH:mm" → ISO; `nextDay` rolls into the following day (night shifts). */
export const combineLocal = (date: string, time: string, nextDay = false): string => {
  const [y, mo, d] = date.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  return new Date(y, mo - 1, d + (nextDay ? 1 : 0), h, mi, 0, 0).toISOString();
};

/** Past absent/late/half-day/missed-checkout days, and any auto-checked-out day. */
export const canFixDay = (row: FixableDay, today: string = localDateString()): boolean =>
  !!row.auto_checkout_session_id ||
  (row.date < today && FIXABLE_STATUSES.has(row.attendance_status));

export interface DayTimes {
  /** What is recorded today ("HH:mm"), if anything. */
  originalIn: string | null;
  originalOut: string | null;
  /** What the form starts with. */
  prefillIn: string;
  prefillOut: string;
}

export const dayTimes = (row: FixableDay): DayTimes => {
  const originalIn = isoToTime(row.check_in_at) ?? twelveHourToTime(row.check_in);
  const originalOut = isoToTime(row.check_out_at) ?? twelveHourToTime(row.check_out);
  const shiftStart = shortTime(row.shift_start_time);
  const shiftEnd = shortTime(row.shift_end_time);
  const isAuto = !!row.auto_checkout_session_id;
  return {
    originalIn,
    originalOut,
    prefillIn: originalIn ?? shiftStart ?? '09:00',
    // An auto check-out time is the system's guess — start from the shift end instead
    prefillOut: isAuto
      ? (shiftEnd ?? isoToTime(row.auto_checkout_at) ?? originalOut ?? '18:00')
      : (originalOut ?? shiftEnd ?? '18:00'),
  };
};

export type CorrectionRequestBody =
  | {
      kind: 'auto-checkout';
      payload: {
        attendance_session_id: string;
        requested_check_out_at: string;
        employee_reason: string;
      };
    }
  | { kind: 'day'; payload: DayCorrectionPayload };

/**
 * Turns the two times the employee entered into the request the server expects.
 * Auto-checked-out days where only the check-out changes keep using the original
 * auto-checkout dispute; everything else is a "fix this day" request whose type
 * follows from what was missing or changed. Returns null when nothing changed.
 */
export const buildCorrectionRequest = (
  row: FixableDay,
  values: { checkIn: string; checkOut: string; reason: string },
): CorrectionRequestBody | null => {
  const { originalIn, originalOut } = dayTimes(row);
  const reason = values.reason.trim();
  const inIso = combineLocal(row.date, values.checkIn);
  const outIso = combineLocal(row.date, values.checkOut, values.checkOut <= values.checkIn);
  const inChanged = values.checkIn !== originalIn;
  const outChanged = values.checkOut !== originalOut;
  const isAuto = !!row.auto_checkout_session_id;

  if (isAuto && !inChanged) {
    return {
      kind: 'auto-checkout',
      payload: {
        attendance_session_id: row.auto_checkout_session_id!,
        requested_check_out_at: outIso,
        employee_reason: reason,
      },
    };
  }

  let type: DayCorrectionType;
  if (!originalIn && !originalOut) type = 'ABSENT';
  else if (!originalIn) type = 'MISSED_CHECK_IN';
  else if ((!originalOut || isAuto) && !inChanged) type = 'MISSED_CHECK_OUT';
  else type = 'WRONG_TIME';

  const sendIn = type === 'ABSENT' || type === 'MISSED_CHECK_IN' || inChanged;
  const sendOut = type === 'ABSENT' || type === 'MISSED_CHECK_OUT' || outChanged || isAuto;
  if (!sendIn && !sendOut) return null;

  return {
    kind: 'day',
    payload: {
      correction_type: type,
      date: row.date,
      ...(sendIn ? { requested_check_in_at: inIso } : {}),
      ...(sendOut ? { requested_check_out_at: outIso } : {}),
      employee_reason: reason,
    },
  };
};
