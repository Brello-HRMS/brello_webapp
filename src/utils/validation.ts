import { z } from 'zod';

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PHONE_E164_OR_LOCAL_REGEX = /^\+?[0-9]{7,15}$/;
export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
export const YEAR_4_DIGIT_REGEX = /^(19|20)\d{2}$/;
export const TIME_24H_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

export const getLocalTodayIso = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const zodErrorsToFieldMap = (error: z.ZodError): Record<string, string> => {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0] ? String(issue.path[0]) : '_form';
    if (!fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  return fieldErrors;
};

export interface FileValidationOptions {
  maxSizeBytes: number;
  allowedMimePrefixes?: string[];
  allowedExactMimes?: string[];
  label?: string;
}

export const validateFileUpload = (
  file: File,
  { maxSizeBytes, allowedMimePrefixes, allowedExactMimes, label = 'File' }: FileValidationOptions,
): string | null => {
  if (file.size > maxSizeBytes) {
    const maxMb = Math.round((maxSizeBytes / (1024 * 1024)) * 10) / 10;
    return `${label} exceeds the ${maxMb}MB size limit.`;
  }

  const mimeOk =
    (!allowedMimePrefixes?.length && !allowedExactMimes?.length) ||
    Boolean(allowedMimePrefixes?.some((prefix) => file.type.startsWith(prefix))) ||
    Boolean(allowedExactMimes?.includes(file.type));

  if (!mimeOk) {
    return `${label} has an unsupported file type (${file.type || 'unknown'}).`;
  }

  return null;
};
