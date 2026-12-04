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

import type { DashboardData } from '../types/dashboardTypes';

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

  const { data: todayAnnouncementsCount = 0 } = useQuery({
    queryKey: ['dashboard', 'today-announcements', adminApp],
    queryFn: async () => {
      if (adminApp) {
        const res = await getAnnouncements({
          page: 1,
          limit: 20,
          status: AnnouncementStatus.PUBLISHED,
        });
        const items = Array.isArray(res?.items) ? res.items : [];
        return items.filter((a) => isSameLocalDay(a.published_at || a.created_at)).length;
      }
      const res = await getEmployeeAnnouncements({ page: 1, limit: 20 });
      const items = Array.isArray(res?.items) ? res.items : [];
      return items.filter((a) => isSameLocalDay(a.published_at)).length;
    },
    enabled: adminApp ? canViewAnnouncement : true,
    retry: false,
    staleTime: 60_000,
  });

  const payrollAmount = useMemo(() => {
    if (!payrollRuns || payrollRuns.length === 0) return '₹0';
    const latestRun = payrollRuns[0];
    const amount = Number(latestRun.total_net ?? latestRun.total_gross ?? 0);
    return Number.isFinite(amount) ? formatInrCurrency(amount) : '₹0';
  }, [payrollRuns]);

  const leaveCount = pendingLeaves?.pagination?.total ?? 0;
  const correctionCount = typeof pendingCorrections === 'number' ? pendingCorrections : 0;

  return {
    stats: {
      totalEmployees: 0,
      employeeTrend: '',
      attendancePercent: '0%',
      attendanceTrend: '',
      payrollAmount,
    },
    approvalItems: [
      {
        label: 'Leave Approvals',
        count: leaveCount,
        iconType: 'leave',
        path: '/attendance/requests',
      },
      {
        label: 'Attendance Corrections',
        count: correctionCount,
        iconType: 'attendance',
        path: '/attendance/daily',
      },
    ],
    birthdays: [],
    announcementCount: todayAnnouncementsCount,
    holidays: [],
    holidayCount: 0,
    newHires: [],
    shiftTime: '',
    shiftDay: '',
  };
};
