import EmployeeReimbursementPage from '../pages/reimbursement/EmployeeReimbursementPage';
import EmployeeAnnouncementPage from '../pages/announcement/EmployeeAnnouncementPage';
import MyLettersPage from '../pages/employee-letters/MyLettersPage';
import MyPayslipsPage from '../pages/employee-payslips/MyPayslipsPage';
import EmployeeLeavePage from '../pages/leave/EmployeeLeavePage';
import MyTeamPage from '../pages/company-structure/MyTeamPage';
import { RequireAccess } from '../components/common';
import { ModuleCode } from '../enum/modules';
import TimesheetPage from '../pages/project/timesheet/TimesheetPage';
import ProjectPage from '../pages/project/ProjectPage';

import type { RouteObject } from 'react-router-dom';

export const employeeRoutes: RouteObject[] = [
  {
    path: 'reimbursement/me',
    element: (
      <RequireAccess module={ModuleCode.REIMBURSEMENT}>
        <EmployeeReimbursementPage />{' '}
      </RequireAccess>
    ),
  },
  {
    path: 'announcements/me',
    element: (
      <RequireAccess module={ModuleCode.ANNOUNCEMENT}>
        <EmployeeAnnouncementPage />
      </RequireAccess>
    ),
  },
  { path: 'letters/me', element: <MyLettersPage /> },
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
      <RequireAccess module={ModuleCode.PROJECT_TIMESHEET}>
        <TimesheetPage />
      </RequireAccess>
    ),
  },
  {
    path: 'project/me',
    element: (
      <RequireAccess module={ModuleCode.PROJECT_PROJECTS}>
        <ProjectPage />
      </RequireAccess>
    ),
  },
];
