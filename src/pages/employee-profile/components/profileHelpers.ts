import type { FieldErrors } from 'react-hook-form';
import type { getMyProfile } from '../../../features/employee/api/employee';

export type ProfileDetail = NonNullable<Awaited<ReturnType<typeof getMyProfile>>['data']>;

export function getErrMsg(err: unknown, fallback: string): string {
  return (err as { message?: string })?.message || fallback;
}

export function getFirstError(errs: FieldErrors): string | undefined {
  return Object.values(errs).find((e) => typeof e?.message === 'string')?.message as
    | string
    | undefined;
}

export function formatDateInput(value?: string | null): string {
  if (!value) return '';
  return value.slice(0, 10);
}

export function formatFileSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
