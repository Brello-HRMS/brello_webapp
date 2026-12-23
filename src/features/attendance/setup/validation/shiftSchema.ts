import { z } from 'zod';

export const shiftSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
    start_time: z.string().min(1, 'Start time is required'),
    end_time: z.string().min(1, 'End time is required'),
    is_night_shift: z.boolean().default(false),
    late_grace_minutes: z.coerce.number().min(0, 'Must be 0 or more').max(240),
    // Optional: without it, open sessions are not closed automatically
    auto_checkout_time: z.string().optional(),
    full_day_hours: z.coerce.number().min(1, 'Must be at least 1 hour').max(24, 'Max 24 hours'),
    half_day_hours: z.coerce
      .number()
      .min(0.5, 'Must be at least 0.5 hours')
      .max(24, 'Max 24 hours'),
  })
  .refine((data) => data.start_time !== data.end_time, {
    message: 'End time must differ from start time',
    path: ['end_time'],
  })
  .refine((data) => data.full_day_hours > data.half_day_hours, {
    message: 'Full day hours must be greater than half day hours',
    path: ['full_day_hours'],
  })
  .refine(
    (data) => {
      if (!data.auto_checkout_time || !data.end_time) return true;
      const [h1, m1] = data.end_time.split(':').map(Number);
      const [h2, m2] = data.auto_checkout_time.split(':').map(Number);
      let endMinutes = h1 * 60 + m1;
      let autoMinutes = h2 * 60 + m2;

      if (data.is_night_shift && data.start_time) {
        const [hs, ms] = data.start_time.split(':').map(Number);
        const startMinutes = hs * 60 + ms;
        if (endMinutes < startMinutes) endMinutes += 1440;
        if (autoMinutes < startMinutes) autoMinutes += 1440;
      }

      return autoMinutes >= endMinutes;
    },
    {
      message: 'Auto checkout time must be after or equal to end time',
      path: ['auto_checkout_time'],
    },
  );

export type ShiftFormInput = z.input<typeof shiftSchema>;
export type ShiftFormOutput = z.output<typeof shiftSchema>;
