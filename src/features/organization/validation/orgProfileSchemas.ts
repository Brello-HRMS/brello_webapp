import { z } from 'zod';

import { EMAIL_REGEX, GSTIN_REGEX, PHONE_E164_OR_LOCAL_REGEX } from '../../../utils/validation';

const URL_OR_DOMAIN_REGEX = /^(https?:\/\/)?([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}(\/[^\s]*)?$/;

export const orgCompanySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Legal name is required')
    .max(150, 'Legal name must be at most 150 characters'),
  registration_no: z
    .string()
    .trim()
    .min(1, 'Registration number is required')
    .max(100, 'Registration number must be at most 100 characters'),
  gst_no: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .refine(
      (v) => !v || GSTIN_REGEX.test(v),
      'Enter a valid 15-character GSTIN (e.g. 29ABCDE1234F1Z5)',
    )
    .optional(),
  domain: z
    .string()
    .trim()
    .refine((v) => !v || URL_OR_DOMAIN_REGEX.test(v), 'Enter a valid website URL or domain')
    .optional(),
  industry_type_id: z.string().trim().optional(),
});

export const orgContactSchema = z.object({
  email: z.string().trim().regex(EMAIL_REGEX, 'Enter a valid official email address'),
  phone: z
    .string()
    .trim()
    .min(1, 'Phone number is required')
    .refine(
      (v) => PHONE_E164_OR_LOCAL_REGEX.test(v.replace(/[\s()-]/g, '')),
      'Enter a valid phone number (7-15 digits)',
    ),
});

export const orgAddressSchema = z.object({
  address: z.string().trim().max(255, 'Address must be at most 255 characters').optional(),
  city: z.string().trim().max(100, 'City must be at most 100 characters').optional(),
  state: z.string().trim().max(100, 'State must be at most 100 characters').optional(),
  zip_code: z
    .string()
    .trim()
    .refine((v) => !v || /^[A-Za-z0-9\s-]{3,12}$/.test(v), 'Enter a valid postal / ZIP code')
    .optional(),
  country: z.string().trim().max(100, 'Country must be at most 100 characters').optional(),
});
