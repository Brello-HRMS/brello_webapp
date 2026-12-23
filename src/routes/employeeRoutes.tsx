import { lazy } from 'react';
import { Navigate } from 'react-router-dom';

import { FeedbackType } from '../features/feedback/types/feedbackTypes';
import { RequireAccess } from '../components/common';
import { ModuleCode } from '../enum/modules';

import type { RouteObject } from 'react-router-dom';

const EmployeeReimbursementPage = lazy(
  () => import('../pages/reimbursement/EmployeeReimbursementPage'),
);
const EmployeeAnnouncementPage = lazy(
  () => import('../pages/announcement/EmployeeAnnouncementPage'),
);
const MyLettersPage = lazy(() => import('../pages/employee-letters/MyLettersPage'));
const MyPayslipsPage = lazy(() => import('../pages/employee-payslips/MyPayslipsPage'));
const EmployeeLeavePage = lazy(() => import('../pages/leave/EmployeeLeavePage'));
const MyTeamPage = lazy(() => import('../pages/company-structure/MyTeamPage'));
const MyProfilePage = lazy(() => import('../pages/employee-profile/MyProfilePage'));
const MyAttendancePage = lazy(() => import('../pages/attendance/MyAttendancePage'));
const EmployeeHolidaysPage = lazy(() => import('../pages/holidays/EmployeeHolidaysPage'));
const PoliciesPage = lazy(() => import('../pages/policies/PoliciesPage'));
const FeedbackPage = lazy(() => import('../pages/feedback/FeedbackPage'));
const TimesheetPage = lazy(() => import('../pages/project/timesheet/TimesheetPage'));
const ProjectPage = lazy(() => import('../pages/project/ProjectPage'));
const ProjectDetailPage = lazy(() => import('../pages/project/ProjectDetailPage'));

export const employeeRoutes: RouteObject[] = [
  {
    path: 'profile',
    element: <MyProfilePage />,
  },
  {
    path: 'attendance/me',
    element: <MyAttendancePage />,
  },
  { path: 'attendance', element: <Navigate to="/attendance/me" replace /> },
  {
    path: 'holiday',
    element: <EmployeeHolidaysPage />,
  },
  { path: 'holidays/me', element: <Navigate to="/holiday" replace /> },
  {
    path: 'reimbursement/me',
    element: (
      <RequireAccess module={[ModuleCode.REIMBURSEMENT, ModuleCode.EMP_REIMBURSEMENT]}>
        <EmployeeReimbursementPage />
      </RequireAccess>
    ),
  },
  {
    path: 'announcements/me',
    element: (
      <RequireAccess module={[ModuleCode.ANNOUNCEMENT, ModuleCode.EMP_ANNOUNCEMENT]}>
        <EmployeeAnnouncementPage />
      </RequireAccess>
    ),
  },
  { path: 'letters/me', element: <MyLettersPage /> },
  { path: 'employee-letters', element: <Navigate to="/letters/me" replace /> },
  { path: 'hr-letters', element: <Navigate to="/letters/me" replace /> },
  { path: 'payslips/me', element: <MyPayslipsPage /> },
  { path: 'payslip', element: <Navigate to="/payslips/me" replace /> },
  { path: 'payroll/payslips', element: <Navigate to="/payslips/me" replace /> },
  { path: 'leave/me', element: <EmployeeLeavePage /> },
  {
    path: 'team',
    element: (
      <RequireAccess module={ModuleCode.EMP_COMPANY_STRUCTURE}>
        <MyTeamPage />
      </RequireAccess>
    ),
  },
  {
    path: 'timesheet/me',
    element: (
      <RequireAccess module={[ModuleCode.PROJECT_TIMESHEET, ModuleCode.EMP_TIMESHEET]}>
        <TimesheetPage />
      </RequireAccess>
    ),
  },
  {
    path: 'project/me',
    element: (
      <RequireAccess module={[ModuleCode.PROJECT_PROJECTS, ModuleCode.EMP_PROJECT]}>
        <ProjectPage mode="employee" />
      </RequireAccess>
    ),
  },
  {
    path: 'project/me/:projectId',
    element: (
      <RequireAccess module={[ModuleCode.PROJECT_PROJECTS, ModuleCode.EMP_PROJECT]}>
        <ProjectDetailPage />
      </RequireAccess>
    ),
  },
  {
    path: 'policy',
    element: (
      <RequireAccess module={[ModuleCode.ORG_POLICIES, ModuleCode.EMP_POLICY]}>
        <PoliciesPage />
      </RequireAccess>
    ),
  },
  { path: 'policies/me', element: <Navigate to="/policy" replace /> },
  // Help & support: one page for feedback and problem reports, used by both apps.
  // The menu's older /support/* addresses open it on the matching type.
  { path: 'support', element: <FeedbackPage /> },
  {
    path: 'support/feedback',
    element: <Navigate to={`/support?type=${FeedbackType.FEEDBACK}`} replace />,
  },
  {
    path: 'support/tickets',
    element: <Navigate to={`/support?type=${FeedbackType.FEEDBACK}`} replace />,
  },
  {
    path: 'support/report',
    element: <Navigate to={`/support?type=${FeedbackType.ISSUE_REPORT}`} replace />,
  },
];
