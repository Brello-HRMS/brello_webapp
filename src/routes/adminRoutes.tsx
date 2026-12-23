import { lazy } from 'react';
import { redirect, Navigate } from 'react-router-dom';

import { getCookie } from '../utils/cookieUtils';
import { isAdminApp } from '../utils/authUtils';
import { RequireAccess } from '../components/common';
import { ModuleCode } from '../enum/modules';

import type { RouteObject } from 'react-router-dom';

const HomePage = lazy(() => import('../pages/HomePage'));
const DailyPreviewPage = lazy(() => import('../pages/attendance/DailyPreviewPage'));
const DepartmentPage = lazy(() => import('../pages/department/DepartmentPage'));
const DepartmentDetailPage = lazy(() => import('../pages/department/DepartmentDetailPage'));
const ClientPage = lazy(() => import('../pages/client/ClientPage'));
const ClientDetailPage = lazy(() => import('../pages/client/ClientDetailPage'));
const DesignationPage = lazy(() => import('../pages/designation/DesignationPage'));
const DesignationDetailPage = lazy(() => import('../pages/designation/DesignationDetailPage'));
const ProjectPage = lazy(() => import('../pages/project/ProjectPage'));
const ProjectDetailPage = lazy(() => import('../pages/project/ProjectDetailPage'));
const PoliciesPage = lazy(() => import('../pages/policies/PoliciesPage'));
const HolidaysPage = lazy(() => import('../pages/holidays/HolidaysPage'));
const HolidayCalendarView = lazy(() => import('../pages/holidays/HolidayCalendarView'));
const EmployeeDirectoryPage = lazy(
  () => import('../pages/Employee/Directory/EmployeeDirectoryPage'),
);
const EmployeeProfileAdminPage = lazy(
  () => import('../pages/Employee/Profile/EmployeeProfilePage'),
);
const PayrollConfigPage = lazy(() => import('../pages/payroll/PayrollConfigPage'));
const PayrollEmployeesPage = lazy(() => import('../pages/payroll/PayrollEmployeesPage'));
const PayrollEmployeeDetailPage = lazy(() => import('../pages/payroll/PayrollEmployeeDetailPage'));
const PayrollRunsPage = lazy(() => import('../pages/payroll/PayrollRunsPage'));
const PayrollRunDetailPage = lazy(() => import('../pages/payroll/PayrollRunDetailPage'));
const RolesPage = lazy(() => import('../pages/access/RolesPage'));
const UsersPage = lazy(() => import('../pages/access/UsersPage'));
const PermissionsPage = lazy(() => import('../pages/access/PermissionsPage'));
const ReimbursementPage = lazy(() => import('../pages/reimbursement/ReimbursementPage'));
const LeaveConfigPage = lazy(() => import('../pages/leave/LeaveConfigPage'));
const AnnouncementPage = lazy(() => import('../pages/announcement/AnnouncementPage'));
const AttendanceSetupPage = lazy(() => import('../pages/attendance/setup/AttendanceSetupPage'));
const LeaveManagementPage = lazy(() => import('../pages/attendance/LeaveManagementPage'));
const LeaveRequestsPage = lazy(() => import('../pages/attendance/LeaveRequestsPage'));
const BillingPlanPage = lazy(() => import('../pages/billing/BillingPlanPage'));
const BillingInvoicePage = lazy(() => import('../pages/billing/BillingInvoicePage'));
const AuditPage = lazy(() => import('../pages/audit/AuditPage'));
const OrganizationProfilePage = lazy(() => import('../pages/organization/OrganizationProfilePage'));
const TimesheetPage = lazy(() => import('../pages/project/timesheet/TimesheetPage'));
const EmailIntegrationPage = lazy(() => import('../pages/integration/EmailIntegrationPage'));
const IssuedLettersPage = lazy(() => import('../pages/letter-management/IssuedLettersPage'));
const LetterSetupPage = lazy(() => import('../pages/letter-management/LetterSetupPage'));
const TemplateEditorPage = lazy(() => import('../pages/letter-management/TemplateEditorPage'));
const OfferCandidatesPage = lazy(() => import('../pages/offer-management/OfferCandidatesPage'));
const OfferCreatePage = lazy(() => import('../pages/offer-management/OfferCreatePage'));
const OfferDetailPage = lazy(() => import('../pages/offer-management/OfferDetailPage'));
const OfferApprovalsPage = lazy(() => import('../pages/offer-management/OfferApprovalsPage'));
const OfferAnalyticsPage = lazy(() => import('../pages/offer-management/OfferAnalyticsPage'));
const OfferSettingsPage = lazy(() => import('../pages/offer-management/OfferSettingsPage'));
const ApprovalsPage = lazy(() => import('../pages/approvals/ApprovalsPage'));
const CompanyStructurePage = lazy(() => import('../pages/company-structure/CompanyStructurePage'));

export const adminRoutes: RouteObject[] = [
  { path: '/dashboard', element: <HomePage /> },

  // One inbox for every approval (leave, corrections, reimbursements, timesheets, offers)
  {
    path: 'approvals',
    element: (
      <RequireAccess
        module={[
          ModuleCode.LEAVE_REQUESTS,
          ModuleCode.ATTENDANCE,
          ModuleCode.ATTENDANCE_DAILY,
          ModuleCode.REIMBURSEMENT,
          ModuleCode.PROJECT_TIMESHEET,
          ModuleCode.OFFER_CANDIDATES,
          ModuleCode.OFFER_APPROVALS,
        ]}
      >
        <ApprovalsPage />
      </RequireAccess>
    ),
  },

  // ── Organisation ─────────────────────────────────────────────────────────
  {
    path: 'organisation/profile',
    element: (
      <RequireAccess module={ModuleCode.ORG_PROFILE}>
        <OrganizationProfilePage />
      </RequireAccess>
    ),
  },
  {
    path: 'organisation/department',
    element: (
      <RequireAccess module={ModuleCode.ORG_DEPARTMENTS}>
        <DepartmentPage />
      </RequireAccess>
    ),
  },
  {
    path: 'organisation/department/:id',
    element: (
      <RequireAccess module={ModuleCode.ORG_DEPARTMENTS}>
        <DepartmentDetailPage />
      </RequireAccess>
    ),
  },
  {
    path: 'organisation/designation',
    element: (
      <RequireAccess module={ModuleCode.ORG_DESIGNATIONS}>
        <DesignationPage />
      </RequireAccess>
    ),
  },
  {
    path: 'organisation/designation/:id',
    element: (
      <RequireAccess module={ModuleCode.ORG_DESIGNATIONS}>
        <DesignationDetailPage />
      </RequireAccess>
    ),
  },
  {
    path: 'organisation/policy',
    element: (
      <RequireAccess module={ModuleCode.ORG_POLICIES}>
        <PoliciesPage />
      </RequireAccess>
    ),
  },
  {
    path: 'organisation/payroll',
    element: (
      <RequireAccess module={ModuleCode.ORG_PAYROLL}>
        <PayrollConfigPage />
      </RequireAccess>
    ),
  },
  // ── Letter Management ────────────────────────────────────────────────────
  {
    path: 'letter-management/issued-letters',
    element: (
      <RequireAccess module={ModuleCode.LETTER_ISSUED}>
        <IssuedLettersPage />
      </RequireAccess>
    ),
  },
  {
    path: 'letter-management/setup',
    element: (
      <RequireAccess module={ModuleCode.LETTER_TEMPLATES}>
        <LetterSetupPage />
      </RequireAccess>
    ),
  },
  {
    path: 'letter-management/templates/new',
    element: (
      <RequireAccess module={ModuleCode.LETTER_TEMPLATES}>
        <TemplateEditorPage />
      </RequireAccess>
    ),
  },
  {
    path: 'letter-management/templates/:id',
    element: (
      <RequireAccess module={ModuleCode.LETTER_TEMPLATES}>
        <TemplateEditorPage />
      </RequireAccess>
    ),
  },

  // ── Leave ─────────────────────────────────────────────────────────────────
  {
    path: 'leave/requests',
    element: (
      <RequireAccess module={ModuleCode.LEAVE_REQUESTS}>
        <LeaveRequestsPage />
      </RequireAccess>
    ),
  },
  {
    path: 'leave/balances',
    element: (
      <RequireAccess module={ModuleCode.LEAVE_BALANCE}>
        <LeaveManagementPage />
      </RequireAccess>
    ),
  },
  {
    path: 'organisation/leave-config',
    element: (
      <RequireAccess module={ModuleCode.LEAVE_SETUP}>
        <LeaveConfigPage />
      </RequireAccess>
    ),
  },

  // ── Company Structure ─────────────────────────────────────────────────────
  {
    path: 'company-structure',
    element: (
      <RequireAccess module={ModuleCode.COMPANY_STRUCTURE}>
        <CompanyStructurePage />
      </RequireAccess>
    ),
  },

  // ── Employee ──────────────────────────────────────────────────────────────
  {
    path: 'employee/directory',
    element: (
      <RequireAccess module={ModuleCode.EMP_DIRECTORY}>
        <EmployeeDirectoryPage />
      </RequireAccess>
    ),
  },
  {
    path: 'employee/profile/:id',
    element: (
      <RequireAccess module={ModuleCode.EMP_PROFILE_ADMIN}>
        <EmployeeProfileAdminPage />
      </RequireAccess>
    ),
  },

  // ── Attendance ────────────────────────────────────────────────────────────
  // Leave lives under /leave/*; the old /attendance/* addresses redirect there
  { path: 'attendance/balance', element: <Navigate to="/leave/balances" replace /> },
  { path: 'attendance/requests', element: <Navigate to="/leave/requests" replace /> },
  {
    path: 'attendance/daily',
    element: (
      <RequireAccess module={ModuleCode.ATTENDANCE_DAILY}>
        <DailyPreviewPage />
      </RequireAccess>
    ),
  },
  {
    path: 'attendance/holidays',
    element: (
      <RequireAccess module={ModuleCode.LEAVE_HOLIDAYS}>
        <HolidaysPage />
      </RequireAccess>
    ),
  },
  {
    path: 'attendance/holidays/:id',
    element: (
      <RequireAccess module={ModuleCode.LEAVE_HOLIDAYS}>
        <HolidayCalendarView />
      </RequireAccess>
    ),
  },
  {
    path: 'attendance/setup',
    element: (
      <RequireAccess module={ModuleCode.ATTENDANCE_SETUP}>
        <AttendanceSetupPage />
      </RequireAccess>
    ),
  },

  // ── Projects ──────────────────────────────────────────────────────────────
  {
    path: 'project/clients',
    element: (
      <RequireAccess module={ModuleCode.PROJECT_CLIENTS}>
        <ClientPage />
      </RequireAccess>
    ),
  },
  {
    path: 'project/clients/:id',
    element: (
      <RequireAccess module={ModuleCode.PROJECT_CLIENTS}>
        <ClientDetailPage />
      </RequireAccess>
    ),
  },
  {
    path: 'project/projects',
    element: (
      <RequireAccess module={ModuleCode.PROJECT_PROJECTS}>
        <ProjectPage />
      </RequireAccess>
    ),
  },
  {
    path: 'project/clients/:clientId/projects/:projectId',
    element: (
      <RequireAccess module={ModuleCode.PROJECT_PROJECTS}>
        <ProjectDetailPage />
      </RequireAccess>
    ),
  },

  // ── Payroll ───────────────────────────────────────────────────────────────
  {
    path: 'payroll/listing',
    element: (
      <RequireAccess module={ModuleCode.PAYROLL_OVERVIEW}>
        <PayrollEmployeesPage />
      </RequireAccess>
    ),
  },
  {
    path: 'payroll/listing/:employeeId',
    element: (
      <RequireAccess module={ModuleCode.PAYROLL_OVERVIEW}>
        <PayrollEmployeeDetailPage />
      </RequireAccess>
    ),
  },
  {
    path: 'payroll/runs',
    element: (
      <RequireAccess module={ModuleCode.PAYROLL_OVERVIEW}>
        <PayrollRunsPage />
      </RequireAccess>
    ),
  },
  {
    path: 'payroll/runs/:runId',
    element: (
      <RequireAccess module={ModuleCode.PAYROLL_OVERVIEW}>
        <PayrollRunDetailPage />
      </RequireAccess>
    ),
  },
  {
    path: 'payroll/process',
    element: <Navigate to="/payroll/runs" replace />,
  },
  {
    path: 'payroll/payslip',
    element: <Navigate to="/payroll/runs" replace />,
  },

  // ── Reimbursement ─────────────────────────────────────────────────────────
  {
    path: 'reimbursement',
    loader: () => {
      if (!getCookie('auth_response')) return redirect('/auth/login');
      return isAdminApp() ? redirect('/reimbursement/list') : redirect('/reimbursement/me');
    },
  },
  {
    path: 'reimbursement/list',
    element: (
      <RequireAccess module={ModuleCode.REIMBURSEMENT}>
        <ReimbursementPage />
      </RequireAccess>
    ),
  },

  // ── Announcements ─────────────────────────────────────────────────────────
  {
    path: 'announcements',
    loader: () => {
      if (!getCookie('auth_response')) return redirect('/auth/login');
      return isAdminApp() ? redirect('/announcements/list') : redirect('/announcements/me');
    },
  },
  {
    path: 'announcements/list',
    element: (
      <RequireAccess module={ModuleCode.ANNOUNCEMENT}>
        <AnnouncementPage />
      </RequireAccess>
    ),
  },

  // ── Access Control ────────────────────────────────────────────────────────
  {
    path: 'access/roles',
    element: (
      <RequireAccess module={ModuleCode.ACCESS_ROLES}>
        <RolesPage />
      </RequireAccess>
    ),
  },
  {
    path: 'access/users',
    element: (
      <RequireAccess module={ModuleCode.ACCESS_USERS}>
        <UsersPage />
      </RequireAccess>
    ),
  },
  {
    path: 'access/permissions',
    element: (
      <RequireAccess module={ModuleCode.ACCESS_PERMISSIONS}>
        <PermissionsPage />
      </RequireAccess>
    ),
  },

  // ── Billing ───────────────────────────────────────────────────────────────
  {
    path: 'billing/plan',
    element: (
      <RequireAccess module={ModuleCode.BILLING_PLAN}>
        <BillingPlanPage />
      </RequireAccess>
    ),
  },
  {
    path: 'billing/invoice',
    element: (
      <RequireAccess module={ModuleCode.BILLING_INVOICE}>
        <BillingInvoicePage />
      </RequireAccess>
    ),
  },
  {
    path: 'billing/payments',
    element: <Navigate to="/billing/invoice" replace />,
  },

  // ── Audit ─────────────────────────────────────────────────────────────────
  {
    path: 'audit',
    element: (
      <RequireAccess module={ModuleCode.AUDIT_LOG}>
        <AuditPage />
      </RequireAccess>
    ),
  },
  { path: 'audit-logs', element: <Navigate to="/audit" replace /> },

  // ── Support ───────────────────────────────────────────────────────────────

  {
    path: 'project/timesheet',
    element: (
      <RequireAccess module={ModuleCode.PROJECT_TIMESHEET}>
        <TimesheetPage mode="admin" />
      </RequireAccess>
    ),
  },

  // ── Integration ───────────────────────────────────────────────────────────
  {
    path: 'integration/email',
    element: (
      <RequireAccess module={ModuleCode.INTEGRATION_EMAIL}>
        <EmailIntegrationPage />
      </RequireAccess>
    ),
  },

  // ── Offer Management ─────────────────────────────────────────────────────
  {
    path: 'offer-management/candidate',
    element: (
      <RequireAccess module={ModuleCode.OFFER_CANDIDATES}>
        <OfferCandidatesPage />
      </RequireAccess>
    ),
  },
  {
    path: 'offer-management/create',
    element: (
      <RequireAccess module={ModuleCode.OFFER_CANDIDATES}>
        <OfferCreatePage />
      </RequireAccess>
    ),
  },
  {
    path: 'offer-management/offers/:id',
    element: (
      <RequireAccess module={ModuleCode.OFFER_CANDIDATES}>
        <OfferDetailPage />
      </RequireAccess>
    ),
  },
  {
    path: 'offer-management/offers/:id/edit',
    element: (
      <RequireAccess module={ModuleCode.OFFER_CANDIDATES}>
        <OfferCreatePage />
      </RequireAccess>
    ),
  },
  {
    path: 'offer-management/approvals',
    element: (
      <RequireAccess module={ModuleCode.OFFER_APPROVALS}>
        <OfferApprovalsPage />
      </RequireAccess>
    ),
  },
  {
    path: 'offer-management/analytics',
    element: (
      <RequireAccess module={ModuleCode.OFFER_ANALYTICS}>
        <OfferAnalyticsPage />
      </RequireAccess>
    ),
  },
  {
    path: 'offer-management/settings',
    element: (
      <RequireAccess module={ModuleCode.OFFER_SETTINGS}>
        <OfferSettingsPage />
      </RequireAccess>
    ),
  },
];
