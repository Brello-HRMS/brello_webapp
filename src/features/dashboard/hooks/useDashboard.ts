import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';

import { getLeaveRequests } from '../../../api/leaveRequests';
import { useModuleAccess } from '../../../hooks/useModuleAccess';
import { apiClient } from '../../../lib/axios';
import { ModuleCode } from '../../../enum/modules';
import { LeaveRequestStatus } from '../../../types/leaveRequest';
import { isAdminApp } from '../../../utils/authUtils';
import { envVars } from '../../../utils/envVars';
import { getAnnouncements, getEmployeeAnnouncements } from '../../announcement/api/announcementApi';
import { AnnouncementStatus } from '../../announcement/types/announcementTypes';
import { getPayrollRuns } from '../../payroll/api/payrollApi';
import { getAllReimbursements } from '../../reimbursement/api/reimbursementApi';

import type { AnnouncementPreview, DashboardData } from '../types/dashboardTypes';

/** Approvals inbox (one page, one tab per request type). */
export const APPROVALS_PATH = '/approvals';
export const approvalsTabPath = (
  tab: 'leave' | 'corrections' | 'reimbursements' | 'timesheets' | 'offers',
) => `${APPROVALS_PATH}?tab=${tab}`;

const LATEST_ANNOUNCEMENTS = 3;

const formatInrCurrency = (amount: number): string =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);

const isSameLocalDay = (iso?: string | null): boolean => {
  if (!iso) return false;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  return d.toDateString() === new Date().toDateString();
};

export const useDashboard = (): DashboardData => {
  const adminApp = isAdminApp();

  const { hasViewAccess: canViewPayroll } = useModuleAccess([
    ModuleCode.PAYROLL,
    ModuleCode.PAYROLL_OVERVIEW,
  ]);
  const { hasViewAccess: canViewLeave } = useModuleAccess([
    ModuleCode.LEAVE,
    ModuleCode.LEAVE_REQUESTS,
  ]);
  const { hasViewAccess: canViewAttendance } = useModuleAccess([
    ModuleCode.ATTENDANCE,
    ModuleCode.ATTENDANCE_DAILY,
  ]);
  const { hasViewAccess: canViewAnnouncement } = useModuleAccess(ModuleCode.ANNOUNCEMENT);
  const { hasViewAccess: canViewReimbursement } = useModuleAccess(ModuleCode.REIMBURSEMENT);

  const { data: payrollRuns } = useQuery({
    queryKey: ['dashboard', 'payroll-runs'],
    queryFn: () => getPayrollRuns(),
    enabled: adminApp && canViewPayroll,
    retry: false,
    staleTime: 60_000,
  });

  const { data: pendingLeaves } = useQuery({
    queryKey: ['dashboard', 'pending-leaves'],
    queryFn: () => getLeaveRequests({ status: [LeaveRequestStatus.PENDING], page: 1, limit: 1 }),
    enabled: adminApp && canViewLeave,
    retry: false,
    staleTime: 60_000,
  });

  const { data: pendingCorrections } = useQuery({
    queryKey: ['dashboard', 'pending-corrections'],
    queryFn: async () => {
      const res = (await apiClient.get(
        `${envVars.BRELLO_BASE_API}/attendance/admin/correction-requests`,
        { params: { approval_status: 'PENDING', limit: 1 } },
      )) as { data?: { total?: number }; total?: number };
      return res?.data?.total ?? res?.total ?? 0;
    },
    enabled: adminApp && canViewAttendance,
    retry: false,
    staleTime: 60_000,
  });

  const { data: pendingReimbursements } = useQuery({
    queryKey: ['dashboard', 'pending-reimbursements'],
    queryFn: () => getAllReimbursements({ status: 'Pending', page: 1, limit: 1 }),
    enabled: adminApp && canViewReimbursement,
    retry: false,
    staleTime: 60_000,
  });

  const { data: announcementSummary } = useQuery({
    queryKey: ['dashboard', 'today-announcements', adminApp],
    queryFn: async (): Promise<{ todayCount: number; latest: AnnouncementPreview[] }> => {
      const items: {
        id: string;
        title: string;
        published_at: string | null;
        created_at?: string;
      }[] = [];
      if (adminApp) {
        const res = await getAnnouncements({
          page: 1,
          limit: 20,
          status: AnnouncementStatus.PUBLISHED,
        });
        if (Array.isArray(res?.items)) items.push(...res.items);
      } else {
        const res = await getEmployeeAnnouncements({ page: 1, limit: 20 });
        if (Array.isArray(res?.items)) items.push(...res.items);
      }
      return {
        todayCount: items.filter((a) => isSameLocalDay(a.published_at || a.created_at)).length,
        latest: items.slice(0, LATEST_ANNOUNCEMENTS).map((a) => ({
          id: a.id,
          title: a.title,
          publishedAt: a.published_at || a.created_at || null,
        })),
      };
    },
    enabled: adminApp ? canViewAnnouncement : true,
    retry: false,
    staleTime: 60_000,
  });

  // Hidden (null) for people without payroll access or when no run exists yet,
  // rather than showing a misleading "₹0".
  const payrollAmount = useMemo(() => {
    if (!payrollRuns || payrollRuns.length === 0) return null;
    const latestRun = payrollRuns[0];
    const amount = Number(latestRun.total_net ?? latestRun.total_gross ?? NaN);
    return Number.isFinite(amount) ? formatInrCurrency(amount) : null;
  }, [payrollRuns]);

  const leaveCount = pendingLeaves?.pagination?.total ?? 0;
  const correctionCount = typeof pendingCorrections === 'number' ? pendingCorrections : 0;
  const reimbursementCount = pendingReimbursements?.pagination?.total ?? 0;

  const approvalItems: DashboardData['approvalItems'] = [];
  if (canViewLeave) {
    approvalItems.push({
      label: 'Leave requests',
      count: leaveCount,
      iconType: 'leave',
      path: approvalsTabPath('leave'),
    });
  }
  if (canViewAttendance) {
    approvalItems.push({
      label: 'Attendance corrections',
      count: correctionCount,
      iconType: 'attendance',
      path: approvalsTabPath('corrections'),
    });
  }
  if (canViewReimbursement) {
    approvalItems.push({
      label: 'Reimbursements',
      count: reimbursementCount,
      iconType: 'reimbursement',
      path: approvalsTabPath('reimbursements'),
    });
  }

  return {
    stats: {
      totalEmployees: 0,
      employeeTrend: '',
      attendancePercent: '0%',
      attendanceTrend: '',
      payrollAmount: adminApp && canViewPayroll ? payrollAmount : null,
    },
    approvalItems,
    birthdays: [],
    announcementCount: announcementSummary?.todayCount ?? 0,
    latestAnnouncements: announcementSummary?.latest ?? [],
    holidays: [],
    holidayCount: 0,
    newHires: [],
    shiftTime: '',
    shiftDay: '',
  };
};
