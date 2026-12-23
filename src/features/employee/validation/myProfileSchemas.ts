import { z } from 'zod';

import { EMAIL_REGEX, PHONE_E164_OR_LOCAL_REGEX } from '../../../utils/validation';

export const emergencyContactSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Contact name is required')
    .max(100, 'Contact name must be at most 100 characters'),
  relation: z.string().trim().min(1, 'Relation is required'),
  phone: z
    .string()
    .trim()
    .min(1, 'Phone number is required')
    .refine(
      (v) => PHONE_E164_OR_LOCAL_REGEX.test(v.replace(/[\s()-]/g, '')),
      'Enter a valid phone number (7-15 digits)',
    ),
  email: z
    .string()
    .trim()
    .refine((v) => !v || EMAIL_REGEX.test(v), 'Enter a valid email address')
    .optional(),
});
