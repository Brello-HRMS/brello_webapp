import { envVars } from '../../../../utils/envVars';

import type { WorkTask, WorkWorkflowStatus } from '../../types/workTypes';

/** Email-intake tickets start their description with "From: <sender>" */
export const parseIntakeSender = (description: string | null | undefined): string | null => {
  if (!description) return null;
  const firstLine = description.split('\n')[0]?.trim() ?? '';
  return firstLine.startsWith('From:') ? firstLine.slice(5).trim() || null : null;
};

/** Description without the leading "From:" line that email intake adds */
export const stripIntakeSender = (description: string | null | undefined): string => {
  if (!description) return '';
  if (!parseIntakeSender(description)) return description;
  return description.split('\n').slice(1).join('\n').trim();
};

export const isEmailIntake = (task: WorkTask): boolean =>
  (task.labels ?? []).includes('email-intake');

/** Where accepted work lands by default: the project's default status, else the first non-done one */
export const defaultAcceptStatusId = (statuses: WorkWorkflowStatus[]): string | undefined =>
  statuses.find((s) => s.is_default)?.id ??
  statuses.find((s) => s.category !== 'DONE')?.id ??
  statuses[0]?.id;

/** The project's inbound-email webhook URL, or null when intake is off */
export const intakeUrlFor = (token: string | null): string | null =>
  token ? `${envVars.BRELLO_BASE_API}/work/inbound-email/${token}` : null;
