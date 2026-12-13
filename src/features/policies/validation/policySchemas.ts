import { z } from 'zod';

export const policyStep1Schema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Policy title is required')
    .max(150, 'Policy title must be at most 150 characters'),
  description: z
    .string()
    .trim()
    .min(1, 'Description is required')
    .max(500, 'Description must be at most 500 characters'),
  policyType: z.string().trim().min(1, 'Policy type is required'),
});

export const policyStep2Schema = z.object({
  content: z.string().trim().min(1, 'Policy content is required'),
});

export const policyEditSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Policy title is required')
    .max(150, 'Policy title must be at most 150 characters'),
  content: z.string().trim().min(1, 'Policy content is required'),
});
