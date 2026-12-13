import { z } from 'zod';

import {
  EMAIL_REGEX,
  getLocalTodayIso,
  PHONE_E164_OR_LOCAL_REGEX,
  YEAR_4_DIGIT_REGEX,
} from '../../../utils/validation';

const validPhoneString = (msg: string) =>
  z
    .string()
    .trim()
    .refine((v) => !v || PHONE_E164_OR_LOCAL_REGEX.test(v.replace(/[\s()-]/g, '')), msg);

export const personalDetailsSchema = z.object({
  phone: validPhoneString('Enter a valid phone number (7-15 digits)').optional(),
  dob: z
    .string()
    .optional()
    .refine((v) => !v || v <= getLocalTodayIso(), 'Date of birth cannot be in the future'),
  gender: z.string().optional(),
  maritalStatus: z.string().optional(),
  bloodGroup: z.string().optional(),
  presentAddress: z.string().trim().max(300, 'Present address is too long').optional(),
  permanentAddress: z.string().trim().max(300, 'Permanent address is too long').optional(),
});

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

export const educationEntrySchema = z.object({
  schoolName: z.string().trim().min(1, 'School/University is required').max(150, 'Too long'),
  degree: z.string().trim().min(1, 'Degree is required').max(100, 'Too long'),
  fieldOfStudy: z.string().trim().min(1, 'Field of study is required').max(100, 'Too long'),
  completionDate: z.string().optional(),
  completionYear: z
    .string()
    .trim()
    .refine((v) => !v || YEAR_4_DIGIT_REGEX.test(v), 'Completion year must be a valid 4-digit year')
    .optional(),
});

export const experienceEntrySchema = z.object({
  company: z.string().trim().min(1, 'Company name is required').max(150, 'Too long'),
  designation: z.string().trim().min(1, 'Designation is required').max(100, 'Too long'),
  fromDate: z.string().min(1, 'Start date is required'),
  isCurrent: z.boolean(),
  description: z
    .string()
    .trim()
    .max(1000, 'Description must be at most 1000 characters')
    .optional(),
});
