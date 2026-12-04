import EmployeeReimbursementPage from '../pages/reimbursement/EmployeeReimbursementPage';
import EmployeeAnnouncementPage from '../pages/announcement/EmployeeAnnouncementPage';
import MyLettersPage from '../pages/employee-letters/MyLettersPage';
import MyPayslipsPage from '../pages/employee-payslips/MyPayslipsPage';
import EmployeeLeavePage from '../pages/leave/EmployeeLeavePage';
import MyTeamPage from '../pages/company-structure/MyTeamPage';
import MyProfilePage from '../pages/employee-profile/MyProfilePage';
import MyAttendancePage from '../pages/attendance/MyAttendancePage';
import EmployeeHolidaysPage from '../pages/holidays/EmployeeHolidaysPage';
import PoliciesPage from '../pages/policies/PoliciesPage';
import FeedbackPage from '../pages/feedback/FeedbackPage';
import { FeedbackType } from '../features/feedback/types/feedbackTypes';
import { RequireAccess } from '../components/common';
import { ModuleCode } from '../enum/modules';
import TimesheetPage from '../pages/project/timesheet/TimesheetPage';
import ProjectPage from '../pages/project/ProjectPage';
import ProjectDetailPage from '../pages/project/ProjectDetailPage';

import type { RouteObject } from 'react-router-dom';

export const employeeRoutes: RouteObject[] = [
  {
    path: 'profile',
    element: <MyProfilePage />,
  },
  {
    path: 'attendance/me',
    element: <MyAttendancePage />,
  },
  {
    path: 'attendance',
    element: <MyAttendancePage />,
  },
  {
    path: 'holiday',
    element: <EmployeeHolidaysPage />,
  },
  {
    path: 'holidays/me',
    element: <EmployeeHolidaysPage />,
  },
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
  { path: 'employee-letters', element: <MyLettersPage /> },
  { path: 'hr-letters', element: <MyLettersPage /> },
  { path: 'payslips/me', element: <MyPayslipsPage /> },
  { path: 'payslip', element: <MyPayslipsPage /> },
  { path: 'payroll/payslips', element: <MyPayslipsPage /> },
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
  {
    path: 'policies/me',
    element: (
      <RequireAccess module={[ModuleCode.ORG_POLICIES, ModuleCode.EMP_POLICY]}>
        <PoliciesPage />
      </RequireAccess>
    ),
  },
  {
    path: 'support/feedback',
    element: <FeedbackPage defaultType={FeedbackType.FEEDBACK} />,
  },
  {
    path: 'support/tickets',
    element: <FeedbackPage defaultType={FeedbackType.FEEDBACK} />,
  },
  {
    path: 'support/report',
    element: <FeedbackPage defaultType={FeedbackType.ISSUE_REPORT} />,
  },
];
