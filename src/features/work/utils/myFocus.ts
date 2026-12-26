import type { WorkTask } from '../types/workTypes';

/**
 * Tasks "My work" counts. The endpoint does not expose status categories, so
 * done-ness comes from the resolution field.
 */
export const isOpenFocusTask = (task: WorkTask): boolean => !task.is_triage && !task.resolution;
