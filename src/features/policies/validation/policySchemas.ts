import { z } from 'zod';

/** One form for both creating and editing a policy. */
export const policyFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Policy title must be at least 2 characters')
    .max(150, 'Policy title must be at most 150 characters'),
  description: z.string().trim().max(500, 'Description must be at most 500 characters'),
  policyType: z.string().trim().min(1, 'Category is required'),
  content: z.string().trim().min(1, 'Policy content is required'),
});

export type PolicyFormValues = z.infer<typeof policyFormSchema>;
