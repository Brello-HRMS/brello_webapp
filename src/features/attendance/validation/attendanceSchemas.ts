import { z } from 'zod';

import { getLocalTodayIso } from '../../../utils/validation';

const parseTimeToMinutes = (t: string): number => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

export const createRuleSchema = z
  .object({
    name: z.string().trim().min(1, 'Rule name is required').max(100, 'Rule name is too long'),
    shift_id: z.string().trim().min(1, 'Shift is required'),
    weekly_off_id: z.string().trim().min(1, 'Weekly off pattern is required'),
    overtime_after_hours: z
      .number({ message: 'Enter valid hours' })
      .min(0, 'Cannot be negative')
      .max(24, 'Cannot exceed 24 hours'),
    overtime_multiplier: z
      .number({ message: 'Enter valid multiplier' })
      .min(1, 'Multiplier must be at least 1')
      .max(10, 'Multiplier cannot exceed 10'),
    require_geo_fencing: z.boolean(),
    allow_multiple_checkins: z.boolean().optional(),
    geo_fence: z
      .object({
        office_name: z.string().trim().min(1, 'Office location name is required'),
        latitude: z.number().min(-90, 'Invalid latitude').max(90, 'Invalid latitude'),
        longitude: z.number().min(-180, 'Invalid longitude').max(180, 'Invalid longitude'),
        radius_meters: z.number().min(10, 'Radius must be at least 10m'),
      })
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.require_geo_fencing && !data.geo_fence) {
      ctx.addIssue({
        code: 'custom',
        path: ['geo_fence'],
        message: 'Please select an office location on the map when geo-fencing is enabled',
      });
    }
  });

export const weeklyOffSchema = z
  .object({
    name: z.string().trim().min(1, 'Pattern name is required').max(100, 'Pattern name is too long'),
    working_days: z.array(z.string()).min(1, 'Select at least one working day'),
    saturday_rule: z.enum(['ALL_WORKING', 'ALL_OFF', 'ODD_OFF', 'EVEN_OFF', 'CUSTOM']),
    saturday_off_weeks: z.array(z.number()),
  })
  .superRefine((data, ctx) => {
    if (data.saturday_rule === 'CUSTOM' && data.saturday_off_weeks.length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['saturday_off_weeks'],
        message: 'Select at least one off Saturday week for custom schedule',
      });
    }
  });

export const manualEntrySchema = z
  .object({
    employee_id: z.string().trim().min(1, 'Employee is required'),
    date: z
      .string()
      .trim()
      .min(1, 'Date is required')
      .refine((d) => d <= getLocalTodayIso(), 'Future dates are not allowed'),
    check_in: z.string().trim().min(1, 'Check-in time is required'),
    check_out: z.string().trim().min(1, 'Check-out time is required'),
    attendance_mode: z.enum(['OFFICE_IN', 'REMOTE_IN']),
    remote_reason: z.string().trim().optional(),
    notes: z.string().trim().max(500, 'Notes must be at most 500 characters').optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.check_in &&
      data.check_out &&
      parseTimeToMinutes(data.check_out) <= parseTimeToMinutes(data.check_in)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['check_out'],
        message: 'End time must be after start time',
      });
    }
    if (data.attendance_mode === 'REMOTE_IN' && !data.remote_reason) {
      ctx.addIssue({
        code: 'custom',
        path: ['remote_reason'],
        message: 'Remote reason is required for remote attendance',
      });
    }
  });

export const correctionRequestSchema = z.object({
  requestedCheckOut: z.string().trim().min(1, 'Please select the actual checkout date and time'),
  correctionReason: z
    .string()
    .trim()
    .min(10, 'Please provide a reason of at least 10 characters')
    .max(500, 'Reason must be at most 500 characters'),
});

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

/** "Fix this day": the times the employee actually worked, plus a reason. */
export const dayCorrectionSchema = z.object({
  checkIn: z.string().regex(HHMM, 'Enter your check-in time'),
  checkOut: z.string().regex(HHMM, 'Enter your check-out time'),
  correctionReason: z
    .string()
    .trim()
    .min(10, 'Please provide a reason of at least 10 characters')
    .max(500, 'Reason must be at most 500 characters'),
});

/** One-drawer attendance policy: hours + weekly offs + rules + who it applies to. */
export const attendancePolicySchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
    start_time: z.string().min(1, 'Start time is required'),
    end_time: z.string().min(1, 'End time is required'),
    working_days: z.array(z.string()).min(1, 'Select at least one working day'),
    saturday_rule: z.enum(['ALL_WORKING', 'ALL_OFF', 'ODD_OFF', 'EVEN_OFF', 'CUSTOM']),
    saturday_off_weeks: z.array(z.number()),
    department_ids: z.array(z.string()),
    employee_ids: z.array(z.string()),
    // Advanced
    late_grace_minutes: z
      .number({ message: 'Enter minutes' })
      .min(0, 'Must be 0 or more')
      .max(240, 'Max 240 minutes'),
    full_day_hours: z
      .number({ message: 'Enter hours' })
      .min(1, 'Must be at least 1 hour')
      .max(24, 'Max 24 hours'),
    half_day_hours: z
      .number({ message: 'Enter hours' })
      .min(0.5, 'Must be at least 0.5 hours')
      .max(24, 'Max 24 hours'),
    auto_checkout_time: z.string().optional(),
    overtime_after_hours: z
      .number({ message: 'Enter valid hours' })
      .min(0, 'Cannot be negative')
      .max(24, 'Cannot exceed 24 hours'),
    overtime_multiplier: z
      .number({ message: 'Enter valid multiplier' })
      .min(1, 'Multiplier must be at least 1')
      .max(10, 'Multiplier cannot exceed 10'),
    require_geo_fencing: z.boolean(),
    allow_multiple_checkins: z.boolean(),
    geo_fence: z
      .object({
        office_name: z.string().trim().min(1, 'Office location name is required'),
        latitude: z.number().min(-90).max(90),
        longitude: z.number().min(-180).max(180),
        radius_meters: z.number().min(10, 'Radius must be at least 10m'),
      })
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.start_time && data.start_time === data.end_time) {
      ctx.addIssue({ code: 'custom', path: ['end_time'], message: 'End time must differ' });
    }
    if (data.full_day_hours <= data.half_day_hours) {
      ctx.addIssue({
        code: 'custom',
        path: ['half_day_hours'],
        message: 'Half day must be shorter than a full day',
      });
    }
    if (data.saturday_rule === 'CUSTOM' && data.saturday_off_weeks.length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['saturday_off_weeks'],
        message: 'Select at least one Saturday',
      });
    }
    if (data.require_geo_fencing && !data.geo_fence) {
      ctx.addIssue({
        code: 'custom',
        path: ['geo_fence'],
        message: 'Pick the office location on the map',
      });
    }
    if (data.auto_checkout_time && data.end_time && data.start_time) {
      const toMin = (t: string) => parseTimeToMinutes(t);
      const start = toMin(data.start_time);
      let end = toMin(data.end_time);
      let auto = toMin(data.auto_checkout_time);
      if (end < start) end += 1440;
      if (auto < start) auto += 1440;
      if (auto < end) {
        ctx.addIssue({
          code: 'custom',
          path: ['auto_checkout_time'],
          message: 'Auto check-out must be at or after the end time',
        });
      }
    }
  });

export type AttendancePolicyFormData = z.infer<typeof attendancePolicySchema>;
