import { z } from 'zod';

import { EMAIL_REGEX, PHONE_E164_OR_LOCAL_REGEX } from '../../../utils/validation';

const optionalNonNegInt = (label: string) =>
  z.preprocess(
    (v) => (v === '' || v === null || v === undefined || Number.isNaN(v) ? undefined : Number(v)),
    z
      .number({ message: `${label} must be a valid number` })
      .min(0, `${label} cannot be negative`)
      .optional(),
  );

export const addCandidateSchema = z.object({
  first_name: z.string().trim().min(1, 'First name is required').max(100, 'Too long'),
  last_name: z.string().trim().min(1, 'Last name is required').max(100, 'Too long'),
  email: z.string().trim().min(1, 'Email is required').regex(EMAIL_REGEX, 'Invalid email address'),
  phone: z
    .string()
    .trim()
    .refine(
      (v) => !v || PHONE_E164_OR_LOCAL_REGEX.test(v.replace(/[\s()-]/g, '')),
      'Enter a valid phone number (7-15 digits)',
    )
    .optional(),
  applied_for: z.string().trim().max(100, 'Too long').optional(),
  current_company: z.string().trim().max(150, 'Too long').optional(),
  experience_years: z.preprocess(
    (v) => (v === '' || v === null || v === undefined || Number.isNaN(v) ? undefined : Number(v)),
    z
      .number({ message: 'Enter valid years of experience' })
      .min(0, 'Experience cannot be negative')
      .max(60, 'Experience cannot exceed 60 years')
      .optional(),
  ),
});

/**
 * The single "Offer" screen of the wizard. Only what's needed to make an offer
 * is required; everything under "More options" is optional (the letter
 * template is pre-selected when there is an obvious choice).
 */
export const offerFormSchema = z.object({
  candidate_id: z.string().trim().min(1, 'Choose a candidate'),
  position: z.string().trim().min(1, 'Position is required').max(150, 'Too long'),
  employment_type: z.enum(['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERNSHIP', 'CONSULTANT'], {
    message: 'Employment type is required',
  }),
  joining_date: z.string().trim().min(1, 'Joining date is required'),
  ctc_annual: z.preprocess(
    (v) => (v === '' || v === null || v === undefined || Number.isNaN(v) ? NaN : Number(v)),
    z
      .number({ message: 'Annual CTC is required' })
      .refine((n) => !Number.isNaN(n), 'Annual CTC is required')
      .gt(0, 'Annual CTC must be greater than 0'),
  ),
  template_id: z.string().trim().min(1, 'Choose the offer letter template'),
  salary_structure_id: z.string().optional(),
  work_mode: z.enum(['ONSITE', 'REMOTE', 'HYBRID']).optional().or(z.literal('')),
  work_location: z.string().trim().max(150, 'Location is too long').optional(),
  probation_days: optionalNonNegInt('Probation period'),
  notice_period_days: optionalNonNegInt('Notice period'),
  policy_ids: z.array(z.string()),
});

export type OfferFormValues = z.input<typeof offerFormSchema>;

/** Blank → null (no default); otherwise 0–3650 whole days. */
const optionalDays = z.preprocess(
  (v) => (v === '' || v === null || v === undefined || Number.isNaN(v) ? null : Number(v)),
  z
    .number()
    .int('Must be a whole number of days')
    .min(0, 'Can’t be negative')
    .max(3650, 'Too many days')
    .nullable(),
);

export const offerSettingsSchema = z.object({
  offer_prefix: z
    .string()
    .trim()
    .min(1, 'Offer prefix is required')
    .max(20, 'Offer prefix must be at most 20 characters'),
  offer_expiry_days: z.preprocess(
    (v) => (v === '' || v === null || v === undefined || Number.isNaN(v) ? NaN : Number(v)),
    z
      .number({ message: 'Offer expiry days is required' })
      .int('Must be a whole number of days')
      .min(1, 'Offer expiry must be at least 1 day')
      .max(365, 'Offer expiry cannot exceed 365 days'),
  ),
  default_template_id: z.string().optional(),
  default_probation_days: optionalDays,
  default_notice_period_days: optionalDays,
  approval_chain: z
    .array(
      z.object({
        role_id: z.string().optional(),
        role_name: z.string().trim().min(1, 'Choose a role for every approver'),
        requires_at_ctc_above: z.preprocess(
          (v) => (v === '' || v === null || v === undefined || Number.isNaN(v) ? undefined : v),
          z.coerce.number().min(0, 'Amount can’t be negative').optional(),
        ),
      }),
    )
    .optional(),
  allow_download: z.boolean(),
  enable_request_changes: z.boolean(),
  enable_digital_signature: z.boolean(),
  auto_welcome_email: z.boolean(),
  required_onboarding_documents: z.array(
    z.object({
      name: z.string().trim().min(1, 'Document name is required').max(120, 'Too long'),
      is_required: z.boolean(),
      description: z.string().trim().max(300, 'Description is too long').optional(),
    }),
  ),
});

export const extendExpirySchema = z
  .number({ message: 'Enter extension days (1-60)' })
  .int('Must be a whole number')
  .min(1, 'Minimum 1 day')
  .max(60, 'Maximum 60 days');

export const portalNegotiateSchema = z.object({
  expected_salary: z
    .string()
    .trim()
    .refine(
      (v) => !v || (Number.isFinite(Number(v)) && Number(v) > 0),
      'Expected salary must be a positive number',
    )
    .optional(),
  comments: z
    .string()
    .trim()
    .min(1, 'Please describe your expectations or concerns')
    .max(1000, 'Comments must be at most 1000 characters'),
});

export const portalRejectSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, 'Please choose a reason')
    .max(1000, 'Reason must be at most 1000 characters'),
  comment: z.string().trim().max(1000, 'Comment must be at most 1000 characters').optional(),
});
