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

export const passwordChangeSchema = z
  .object({
    old_password: z.string().min(1, 'Current password is required.'),
    new_password: z
      .string()
      .min(8, 'New password must be at least 8 characters long.')
      .regex(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).{8,}$/,
        'New password must include uppercase, lowercase, number, and special character.',
      ),
    confirm_password: z.string().min(1, 'Please confirm your new password.'),
  })
  .refine((d) => d.new_password !== d.old_password, {
    message: 'New password must be different from current password.',
    path: ['new_password'],
  })
  .refine((d) => d.new_password === d.confirm_password, {
    message: 'New passwords do not match.',
    path: ['confirm_password'],
  });
