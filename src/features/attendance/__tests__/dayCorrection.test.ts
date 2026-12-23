import { describe, it, expect, vi } from 'vitest';

import {
  buildCorrectionRequest,
  canFixDay,
  combineLocal,
  dayTimes,
  twelveHourToTime,
} from '../utils/dayCorrection';
import * as attendanceApi from '../api/attendanceApi';
import { apiClient } from '../../../lib/axios';

vi.mock('../../../lib/axios', () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));

const DAY = '2026-12-10';
const iso = (time: string, nextDay = false) => combineLocal(DAY, time, nextDay);

describe('Fix this day — request building', () => {
  it('parses the history API 12-hour times', () => {
    expect(twelveHourToTime('09:05 AM')).toBe('09:05');
    expect(twelveHourToTime('12:30 PM')).toBe('12:30');
    expect(twelveHourToTime('12:10 AM')).toBe('00:10');
    expect(twelveHourToTime('—')).toBeNull();
  });

  it('offers the fix on past absent / late / missed-checkout / auto-checkout days only', () => {
    const today = '2026-12-20';
    expect(canFixDay({ date: DAY, attendance_status: 'ABSENT' }, today)).toBe(true);
    expect(canFixDay({ date: DAY, attendance_status: 'LATE' }, today)).toBe(true);
    expect(canFixDay({ date: DAY, attendance_status: 'MISSED_CHECKOUT' }, today)).toBe(true);
    expect(
      canFixDay({ date: DAY, attendance_status: 'PRESENT', auto_checkout_session_id: 's1' }, today),
    ).toBe(true);
    expect(canFixDay({ date: DAY, attendance_status: 'PRESENT' }, today)).toBe(false);
    expect(canFixDay({ date: DAY, attendance_status: 'ON_LEAVE' }, today)).toBe(false);
    expect(canFixDay({ date: today, attendance_status: 'ABSENT' }, today)).toBe(false);
  });

  it('pre-fills with recorded times, else the shift', () => {
    expect(
      dayTimes({
        date: DAY,
        attendance_status: 'ABSENT',
        shift_start_time: '10:00',
        shift_end_time: '19:00',
      }),
    ).toMatchObject({ originalIn: null, prefillIn: '10:00', prefillOut: '19:00' });
    expect(
      dayTimes({
        date: DAY,
        attendance_status: 'LATE',
        check_in: '09:40 AM',
        check_out: '06:00 PM',
      }),
    ).toMatchObject({ prefillIn: '09:40', prefillOut: '18:00' });
  });

  it('absent day → ABSENT with both times', () => {
    const body = buildCorrectionRequest(
      { date: DAY, attendance_status: 'ABSENT' },
      { checkIn: '09:00', checkOut: '18:00', reason: '  Device was down  ' },
    );
    expect(body).toEqual({
      kind: 'day',
      payload: {
        correction_type: 'ABSENT',
        date: DAY,
        requested_check_in_at: iso('09:00'),
        requested_check_out_at: iso('18:00'),
        employee_reason: 'Device was down',
      },
    });
  });

  it('late day with a changed check-in → WRONG_TIME with only check-in', () => {
    const body = buildCorrectionRequest(
      { date: DAY, attendance_status: 'LATE', check_in: '09:40 AM', check_out: '06:00 PM' },
      { checkIn: '09:00', checkOut: '18:00', reason: 'Gate scanner was slow' },
    );
    expect(body).toEqual({
      kind: 'day',
      payload: {
        correction_type: 'WRONG_TIME',
        date: DAY,
        requested_check_in_at: iso('09:00'),
        employee_reason: 'Gate scanner was slow',
      },
    });
  });

  it('missed check-out → MISSED_CHECK_OUT; night shift rolls into the next day', () => {
    const body = buildCorrectionRequest(
      { date: DAY, attendance_status: 'MISSED_CHECKOUT', check_in: '10:00 PM' },
      { checkIn: '22:00', checkOut: '06:00', reason: 'Forgot to check out' },
    );
    expect(body).toMatchObject({
      kind: 'day',
      payload: {
        correction_type: 'MISSED_CHECK_OUT',
        requested_check_out_at: iso('06:00', true),
      },
    });
    expect(body?.kind === 'day' && body.payload.requested_check_in_at).toBeFalsy();
  });

  it('auto-checkout day with the same check-in keeps the original dispute flow', () => {
    const body = buildCorrectionRequest(
      {
        date: DAY,
        attendance_status: 'PRESENT',
        check_in: '09:05 AM',
        check_out: '11:59 PM',
        auto_checkout_session_id: 'ses-1',
      },
      { checkIn: '09:05', checkOut: '18:15', reason: 'Left at quarter past six' },
    );
    expect(body).toEqual({
      kind: 'auto-checkout',
      payload: {
        attendance_session_id: 'ses-1',
        requested_check_out_at: iso('18:15'),
        employee_reason: 'Left at quarter past six',
      },
    });
  });

  it('returns null when nothing changed', () => {
    expect(
      buildCorrectionRequest(
        { date: DAY, attendance_status: 'LATE', check_in: '09:40 AM', check_out: '06:00 PM' },
        { checkIn: '09:40', checkOut: '18:00', reason: 'Nothing changed here' },
      ),
    ).toBeNull();
  });
});

describe('attendance feature API — new endpoints', () => {
  it('posts day corrections and policy removals to the right URLs', async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: { id: 'x' } } as never);

    await attendanceApi.submitDayCorrection({
      correction_type: 'ABSENT',
      date: DAY,
      requested_check_in_at: iso('09:00'),
      requested_check_out_at: iso('18:00'),
      employee_reason: 'Device was down',
    });
    expect(apiClient.post).toHaveBeenCalledWith(
      expect.stringContaining('/attendance/me/correction-requests'),
      expect.objectContaining({ correction_type: 'ABSENT', date: DAY }),
    );

    await attendanceApi.unassignRuleFromDepartments('rule-1', ['d1']);
    expect(apiClient.post).toHaveBeenCalledWith(
      expect.stringContaining('/attendance/rules/rule-1/unassign/departments'),
      { department_ids: ['d1'] },
    );
    await attendanceApi.unassignRuleFromEmployees('rule-1', ['e1']);
    expect(apiClient.post).toHaveBeenCalledWith(
      expect.stringContaining('/attendance/rules/rule-1/unassign/employees'),
      { employee_ids: ['e1'] },
    );
  });
});
