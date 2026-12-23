import { z } from 'zod';

import {
  EMAIL_REGEX,
  PHONE_E164_OR_LOCAL_REGEX,
  YEAR_4_DIGIT_REGEX,
} from '../../../utils/validation';

/** "Quick add": only what's needed to create the employee and invite them. */
export const quickAddSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(100, 'Too long'),
  lastName: z.string().trim().min(1, 'Last name is required').max(100, 'Too long'),
  email: z.string().trim().min(1, 'Email is required').regex(EMAIL_REGEX, 'Enter a valid email'),
  departmentId: z.string().min(1, 'Department is required'),
  designationId: z.string().min(1, 'Designation is required'),
  /** '' = no manager */
  reportsTo: z.string(),
  joiningDate: z.string().min(1, 'Date of joining is required'),
  sendInvite: z.boolean(),
});
export type QuickAddValues = z.infer<typeof quickAddSchema>;

/** Job details card on the profile. One date: "Date of joining". */
export const jobDetailsSchema = z.object({
  departmentId: z.string().min(1, 'Department is required'),
  designationId: z.string().min(1, 'Designation is required'),
  reportsTo: z.string(),
  joiningDate: z.string().min(1, 'Date of joining is required'),
  employmentType: z.string().optional(),
  workLocation: z.string().optional(),
  probationPeriod: z.string().optional(),
  notes: z.string().trim().max(500, 'Notes must be at most 500 characters').optional(),
});
export type JobDetailsValues = z.infer<typeof jobDetailsSchema>;

const optionalPhone = z
  .string()
  .trim()
  .refine(
    (v) => !v || PHONE_E164_OR_LOCAL_REGEX.test(v.replace(/[\s()-]/g, '')),
    'Enter a valid phone number (7-15 digits)',
  );

export const personalInfoSchema = z.object({
  phone: optionalPhone,
  dob: z.string(),
  gender: z.string(),
  maritalStatus: z.string(),
  bloodGroup: z.string(),
  presentAddress: z.string().trim().max(300, 'Address must be at most 300 characters'),
  permanentAddress: z.string().trim().max(300, 'Address must be at most 300 characters'),
});
export type PersonalInfoValues = z.infer<typeof personalInfoSchema>;

const ACCOUNT_NUMBER_REGEX = /^\d{9,18}$/;
const BANK_NAME_REGEX = /^[A-Za-z][A-Za-z .&'-]*$/;
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const UAN_REGEX = /^\d{12}$/;

export const payrollSchema = z.object({
  taxRegime: z.string().min(1, 'Tax regime is required'),
  pan: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .refine((v) => v.length > 0, 'PAN is required')
    .refine((v) => PAN_REGEX.test(v), 'Enter a valid PAN (e.g. ABCDE1234F)'),
  uan: z
    .string()
    .trim()
    .optional()
    .refine((val) => !val || UAN_REGEX.test(val), 'UAN must be 12 digits'),
  accountNumber: z
    .string()
    .trim()
    .min(1, 'Account number is required')
    .regex(ACCOUNT_NUMBER_REGEX, 'Account number must be 9-18 digits'),
  bankName: z
    .string()
    .trim()
    .min(1, 'Bank name is required')
    .regex(BANK_NAME_REGEX, 'Enter a valid bank name'),
  ifscCode: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .refine((v) => v.length > 0, 'IFSC code is required')
    .refine((v) => IFSC_REGEX.test(v), 'Enter a valid IFSC code (e.g. ABCD0123456)'),
});
export type PayrollInput = z.input<typeof payrollSchema>;
export type PayrollValues = z.output<typeof payrollSchema>;

/** Education asks for the completion year only (the API's date is derived from it). */
export const educationSchema = z.object({
  schoolName: z.string().trim().min(1, 'School or university is required').max(150, 'Too long'),
  degree: z.string().trim().min(1, 'Degree is required').max(100, 'Too long'),
  fieldOfStudy: z.string().trim().min(1, 'Field of study is required').max(100, 'Too long'),
  completionYear: z
    .string()
    .trim()
    .min(1, 'Year is required')
    .regex(YEAR_4_DIGIT_REGEX, 'Enter a 4-digit year (e.g. 2022)'),
});
export type EducationValues = z.infer<typeof educationSchema>;

export const experienceSchema = z
  .object({
    company: z.string().trim().min(1, 'Company name is required').max(150, 'Too long'),
    designation: z.string().trim().min(1, 'Designation is required').max(100, 'Too long'),
    fromDate: z.string().min(1, 'Start date is required'),
    toDate: z.string().optional(),
    isCurrent: z.boolean(),
    description: z.string().trim().max(1000, 'Description is too long').optional(),
  })
  .refine((d) => d.isCurrent || !!d.toDate?.trim(), {
    message: 'End date is required unless they still work here',
    path: ['toDate'],
  })
  .refine((d) => d.isCurrent || !d.toDate || !d.fromDate || d.toDate >= d.fromDate, {
    message: 'End date must be on or after the start date',
    path: ['toDate'],
  });
export type ExperienceValues = z.infer<typeof experienceSchema>;

/** The API needs a completion date; keep the stored one if the year is unchanged. */
export const completionDateForYear = (year: string, existingDate?: string | null) =>
  existingDate && existingDate.startsWith(year) ? existingDate.slice(0, 10) : `${year}-01-01`;
