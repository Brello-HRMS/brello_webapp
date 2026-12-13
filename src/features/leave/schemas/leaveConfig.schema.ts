import { z } from 'zod';

export const leaveTypeSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, 'Leave type name is required').max(100),
  days: z.number().min(0, 'Days must be at least 0').max(366, 'Days cannot exceed 366'),
  accrual: z.enum(['none', 'monthly', 'yearly']),
  allowHalfDay: z.boolean(),
});

export const leaveRulesSchema = z
  .object({
    approvalRequired: z.boolean(),
    maxPerMonth: z.number().min(0).max(31).optional(),
    allowHalfDay: z.boolean(),
    allowBackdated: z.boolean(),
    maxBackdatedDays: z.number().min(0).max(365).optional(),
    sandwichRule: z.boolean(),
  })
  .refine(
    (data) => {
      if (
        data.allowBackdated &&
        (data.maxBackdatedDays === undefined || data.maxBackdatedDays <= 0)
      ) {
        return false;
      }
      return true;
    },
    {
      message: 'Max backdated days must be greater than 0 when backdated leave is allowed',
      path: ['maxBackdatedDays'],
    },
  );

export const leaveConfigSchema = z
  .object({
    totalLeave: z.number().min(1, 'Total leave must be greater than 0').max(366),
    rules: leaveRulesSchema,
    leaveTypes: z.array(leaveTypeSchema),
  })
  .refine(
    (data) => {
      const names = data.leaveTypes.map((t) => t.name.trim().toLowerCase());
      return new Set(names).size === names.length;
    },
    {
      message: 'Leave type names must be unique',
      path: ['leaveTypes'],
    },
  )
  .refine(
    (data) => {
      const totalAllocated = data.leaveTypes.reduce((sum, type) => sum + type.days, 0);
      return totalAllocated === data.totalLeave;
    },
    {
      message: 'Allocated leave must equal total leave',
      path: ['leaveTypes'],
    },
  );

export type LeaveConfigFormValues = z.infer<typeof leaveConfigSchema>;
export type LeaveTypeFormValues = z.infer<typeof leaveTypeSchema>;
export type LeaveRulesFormValues = z.infer<typeof leaveRulesSchema>;
