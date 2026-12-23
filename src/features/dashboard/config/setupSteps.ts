import type { SetupStatusResponse } from '../api/orgSetup';

export type SetupStepKey = keyof SetupStatusResponse['steps'];

export interface SetupStep {
  key: SetupStepKey;
  title: string;
  description: string;
  path: string;
}

/**
 * Organisation setup steps, in the order we recommend doing them.
 * Shared by the dashboard Setup guide and the post-sign-up Welcome screen so
 * both always show the same list in the same order.
 */
export const SETUP_STEPS: SetupStep[] = [
  {
    key: 'DEPARTMENTS',
    title: 'Add departments',
    description: 'Shape your organisation the way it works.',
    path: '/organisation/department',
  },
  {
    key: 'DESIGNATIONS',
    title: 'Add designations',
    description: 'Job titles you can assign to employees.',
    path: '/organisation/designation',
  },
  {
    key: 'EMPLOYEES',
    title: 'Add employees',
    description: 'Bring your team on board.',
    path: '/employee/directory',
  },
  {
    key: 'COMPANY_POLICIES',
    title: 'Add company policies',
    description: 'Share handbooks and rules with everyone.',
    path: '/organisation/policy',
  },
  {
    key: 'LEAVE',
    title: 'Set up leave',
    description: 'Leave types, allowances and approvals.',
    path: '/organisation/leave-config',
  },
  {
    key: 'ATTENDANCE',
    title: 'Set up attendance',
    description: 'Shifts, check-in rules and locations.',
    path: '/attendance/setup',
  },
  {
    key: 'PAYROLL',
    title: 'Set up payroll',
    description: 'Salary components and pay schedule.',
    path: '/organisation/payroll',
  },
];

export const SETUP_GUIDE_DISMISSED_KEY = 'brello_setup_guide_dismissed';
export const SETUP_GUIDE_COLLAPSED_KEY = 'brello_setup_guide_minimized';
