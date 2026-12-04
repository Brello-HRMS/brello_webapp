import { redirect, Navigate } from 'react-router-dom';

import { getCookie } from '../utils/cookieUtils';
import { isAdminApp } from '../utils/authUtils';
import { RequireAccess } from '../components/common';
import { ModuleCode } from '../enum/modules';
import HomePage from '../pages/HomePage';
import DailyPreviewPage from '../pages/attendance/DailyPreviewPage';
import DepartmentPage from '../pages/department/DepartmentPage';
import DepartmentDetailPage from '../pages/department/DepartmentDetailPage';
import ClientPage from '../pages/client/ClientPage';
import ClientDetailPage from '../pages/client/ClientDetailPage';
import DesignationPage from '../pages/designation/DesignationPage';
import DesignationDetailPage from '../pages/designation/DesignationDetailPage';
import ProjectPage from '../pages/project/ProjectPage';
import ProjectDetailPage from '../pages/project/ProjectDetailPage';
import PoliciesPage from '../pages/policies/PoliciesPage';
import HolidaysPage from '../pages/holidays/HolidaysPage';
import HolidayCalendarView from '../pages/holidays/HolidayCalendarView';
import EmployeeDirectoryPage from '../pages/Employee/Directory/EmployeeDirectoryPage';
import EmployeeProfileAdminPage from '../pages/Employee/Profile/EmployeeProfilePage';
import PayrollConfigPage from '../pages/payroll/PayrollConfigPage';
import PayrollEmployeesPage from '../pages/payroll/PayrollEmployeesPage';
import PayrollEmployeeDetailPage from '../pages/payroll/PayrollEmployeeDetailPage';
import PayrollRunsPage from '../pages/payroll/PayrollRunsPage';
import PayrollRunDetailPage from '../pages/payroll/PayrollRunDetailPage';
import RolesPage from '../pages/access/RolesPage';
import UsersPage from '../pages/access/UsersPage';
import PermissionsPage from '../pages/access/PermissionsPage';
import ReimbursementPage from '../pages/reimbursement/ReimbursementPage';
import LeaveConfigPage from '../pages/leave/LeaveConfigPage';
import AnnouncementPage from '../pages/announcement/AnnouncementPage';
import AttendanceSetupPage from '../pages/attendance/setup/AttendanceSetupPage';
import LeaveManagementPage from '../pages/attendance/LeaveManagementPage';
import LeaveRequestsPage from '../pages/attendance/LeaveRequestsPage';
import BillingPlanPage from '../pages/billing/BillingPlanPage';
import BillingInvoicePage from '../pages/billing/BillingInvoicePage';
import FeedbackPage from '../pages/feedback/FeedbackPage';
import { FeedbackType } from '../features/feedback/types/feedbackTypes';
import AuditPage from '../pages/audit/AuditPage';
import OrganizationProfilePage from '../pages/organization/OrganizationProfilePage';
import TimesheetPage from '../pages/project/timesheet/TimesheetPage';
import EmailIntegrationPage from '../pages/integration/EmailIntegrationPage';
import IssuedLettersPage from '../pages/letter-management/IssuedLettersPage';
import LetterSetupPage from '../pages/letter-management/LetterSetupPage';
import TemplateEditorPage from '../pages/letter-management/TemplateEditorPage';
import OfferCandidatesPage from '../pages/offer-management/OfferCandidatesPage';
import OfferCreatePage from '../pages/offer-management/OfferCreatePage';
import OfferDetailPage from '../pages/offer-management/OfferDetailPage';
import OfferApprovalsPage from '../pages/offer-management/OfferApprovalsPage';
import OfferAnalyticsPage from '../pages/offer-management/OfferAnalyticsPage';
import OfferSettingsPage from '../pages/offer-management/OfferSettingsPage';
import CompanyStructurePage from '../pages/company-structure/CompanyStructurePage';

import type { RouteObject } from 'react-router-dom';

export const adminRoutes: RouteObject[] = [
  { path: '/dashboard', element: <HomePage /> },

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
  {
    path: 'attendance/balance',
    element: (
      <RequireAccess module={ModuleCode.LEAVE_BALANCE}>
        <LeaveManagementPage />
      </RequireAccess>
    ),
  },
  {
    path: 'attendance/requests',
    element: (
      <RequireAccess module={ModuleCode.LEAVE_REQUESTS}>
        <LeaveRequestsPage />
      </RequireAccess>
    ),
  },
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
    path: 'audit-logs',
    element: (
      <RequireAccess module={ModuleCode.AUDIT_LOG}>
        <AuditPage />
      </RequireAccess>
    ),
  },

  // ── Support ───────────────────────────────────────────────────────────────
  {
    path: 'support/feedback',
    element: (
      <RequireAccess module={ModuleCode.SUPPORT_FEEDBACK}>
        <FeedbackPage defaultType={FeedbackType.FEEDBACK} />
      </RequireAccess>
    ),
  },
  {
    path: 'support/report',
    element: (
      <RequireAccess module={ModuleCode.SUPPORT_REPORT}>
        <FeedbackPage defaultType={FeedbackType.ISSUE_REPORT} />
      </RequireAccess>
    ),
  },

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
