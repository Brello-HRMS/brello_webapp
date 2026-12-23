import { z } from 'zod';

import { getLocalTodayIso } from '../../../utils/validation';

export const addReimbursementSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(255),
  /** '' = no category */
  category: z.string().optional(),
  expense_description: z.string().trim().optional(),
  expense_date: z
    .string()
    .min(1, 'Date is required')
    .refine((val) => val.slice(0, 10) <= getLocalTodayIso(), {
      message: 'Expense date cannot be in the future',
    }),
  amount: z
    .string()
    .trim()
    .min(1, 'Amount is required')
    .refine((val) => Number.isFinite(Number(val)) && Number(val) > 0, {
      message: 'Amount must be greater than 0',
    }),
});

export type AddReimbursementFormData = z.infer<typeof addReimbursementSchema>;

export const editStatusSchema = z
  .object({
    status: z.enum(['Pending', 'Approved', 'Rejected']),
    rejection_reason: z.string().optional(),
    is_paid: z.boolean(),
  })
  .refine(
    (data) => {
      if (data.status === 'Rejected') return !!data.rejection_reason?.trim();
      return true;
    },
    { message: 'Rejection reason is required', path: ['rejection_reason'] },
  )
  .refine(
    (data) => {
      if (data.is_paid && data.status !== 'Approved') return false;
      return true;
    },
    { message: 'Only approved reimbursements can be marked as paid', path: ['is_paid'] },
  );

export type EditStatusFormData = z.infer<typeof editStatusSchema>;

export const rejectReasonSchema = z.object({
  rejection_reason: z.string().trim().min(1, 'Add a reason so the employee knows what to fix'),
});

export type RejectReasonFormData = z.infer<typeof rejectReasonSchema>;
