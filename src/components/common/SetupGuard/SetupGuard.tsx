import React from 'react';
import { useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

import { useOrgSetupStatus } from '../../../features/dashboard/hooks/useOrgSetupStatus';
import { isAdminApp } from '../../../utils/authUtils';
import { SetupRequiredBlocker } from '../RequireAccess/SetupRequiredBlocker';
import styles from '../RequireAccess/RequireAccess.module.scss'; // Reuse loader styles

import type { SetupStatusResponse } from '../../../features/dashboard/api/orgSetup';

export type SetupStepKey = keyof SetupStatusResponse['steps'];

export interface MissingDependency {
  key: SetupStepKey;
  label: string;
  path: string;
}

const STEP_META: Record<SetupStepKey, { label: string; path: string }> = {
  DEPARTMENTS: { label: 'Departments', path: '/organisation/department' },
  DESIGNATIONS: { label: 'Designations', path: '/organisation/designation' },
  COMPANY_POLICIES: { label: 'Company policies', path: '/organisation/policy' },
  PAYROLL: { label: 'Payroll settings', path: '/organisation/payroll' },
  LEAVE: { label: 'Leave settings', path: '/organisation/leave-config' },
  ATTENDANCE: { label: 'Attendance setup', path: '/attendance/setup' },
  EMPLOYEES: { label: 'Employees', path: '/employee/directory' },
};

// Interdependent module rules: a module is locked until all of its
// prerequisite owner setup steps are completed.
const MODULE_DEPENDENCIES: Array<{ pattern: RegExp; requires: SetupStepKey[] }> = [
  { pattern: /^\/organisation\/designation(\/.*)?$/, requires: ['DEPARTMENTS'] },
  { pattern: /^\/company-structure(\/.*)?$/, requires: ['DEPARTMENTS', 'DESIGNATIONS'] },
  {
    pattern: /^\/employee\/(directory|profile)(\/.*)?$/,
    requires: ['DEPARTMENTS', 'DESIGNATIONS'],
  },
  { pattern: /^\/attendance\/daily(\/.*)?$/, requires: ['ATTENDANCE', 'EMPLOYEES'] },
  {
    pattern: /^\/(attendance\/(balance|requests)|leave\/(balances|requests))(\/.*)?$/,
    requires: ['LEAVE', 'EMPLOYEES'],
  },
  {
    pattern: /^\/payroll\/(listing|runs|process|payslip)(\/.*)?$/,
    requires: ['PAYROLL', 'EMPLOYEES'],
  },
  { pattern: /^\/reimbursement(\/.*)?$/, requires: ['EMPLOYEES'] },
  { pattern: /^\/project\/(projects|timesheet)(\/.*)?$/, requires: ['EMPLOYEES'] },
  { pattern: /^\/letter-management\/issued-letters(\/.*)?$/, requires: ['EMPLOYEES'] },
  {
    pattern: /^\/offer-management(\/.*)?$/,
    requires: ['DEPARTMENTS', 'DESIGNATIONS', 'PAYROLL'],
  },
  { pattern: /^\/announcements(\/.*)?$/, requires: ['EMPLOYEES'] },
];

// eslint-disable-next-line react-refresh/only-export-components
export const SETUP_FREE_PATHS = [
  /^\/$/,
  /^\/dashboard\/?$/,
  /^\/organisation\/profile(\/.*)?$/,
  /^\/organisation\/department(\/.*)?$/,
  /^\/organisation\/policy(\/.*)?$/,
  /^\/organisation\/payroll(\/.*)?$/,
  /^\/organisation\/leave-config(\/.*)?$/,
  /^\/attendance\/setup(\/.*)?$/,
  /^\/attendance\/holidays(\/.*)?$/,
  /^\/billing(\/.*)?$/,
];

// eslint-disable-next-line react-refresh/only-export-components
export function getMissingDependenciesForPath(
  pathname: string | undefined,
  setupData: SetupStatusResponse | null | undefined,
): MissingDependency[] {
  if (!pathname || !setupData || setupData.completionPercentage >= 100 || !setupData.steps) {
    return [];
  }
  const rule = MODULE_DEPENDENCIES.find((entry) => entry.pattern.test(pathname));
  if (!rule) return [];
  return rule.requires
    .filter((key) => !setupData.steps[key])
    .map((key) => ({ key, ...STEP_META[key] }));
}

// eslint-disable-next-line react-refresh/only-export-components
export function isPathLocked(
  pathname: string | undefined,
  setupData: SetupStatusResponse | null | undefined,
): boolean {
  return getMissingDependenciesForPath(pathname, setupData).length > 0;
}

export const SetupGuard: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { data: setupData, isLoading: isSetupLoading } = useOrgSetupStatus();
  const location = useLocation();
  const isAdmin = isAdminApp();

  if (isAdmin && isSetupLoading) {
    return (
      <div className={styles.loader}>
        <Loader2 className={styles.spin} size={32} />
      </div>
    );
  }

  const missingDeps = isAdmin ? getMissingDependenciesForPath(location.pathname, setupData) : [];

  if (missingDeps.length > 0) {
    return <SetupRequiredBlocker missingDeps={missingDeps} />;
  }

  return <>{children}</>;
};
