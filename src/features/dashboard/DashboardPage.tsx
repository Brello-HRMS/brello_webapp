import React from 'react';
import { Users, CalendarCheck2, HandCoins } from 'lucide-react';

import { getAuthUser } from '../../utils/authUtils';
import { getGreeting } from '../../utils/timeUtils';

import { ClockInCard } from './components/ClockInCard/ClockInCard';
import { StatCard } from './components/StatCard/StatCard';
import { ApprovalRequestsCard } from './components/ApprovalRequestsCard/ApprovalRequestsCard';
import { BirthdaysCard } from './components/BirthdaysCard/BirthdaysCard';
import { AnnouncementCard } from './components/AnnouncementCard/AnnouncementCard';
import { DailyAttendanceReport } from './components/DailyAttendanceReport/DailyAttendanceReport';
import { HolidaysCard } from './components/HolidaysCard/HolidaysCard';
import { NewHiresCard } from './components/NewHiresCard/NewHiresCard';
import { SetupGuide } from './components/SetupGuide/SetupGuide';
import { EmployeeDailyAttendanceCard } from './components/EmployeeDailyAttendanceCard/EmployeeDailyAttendanceCard';
import { QuickActions } from './components/QuickActions/QuickActions';
import { MyRequestsCard } from './components/MyRequestsCard/MyRequestsCard';
import { useDashboardWidgets, DashboardWidget } from './config/dashboardWidgets';
import { useDashboard } from './hooks/useDashboard';
import { useDashboardStats } from './hooks/useDashboardStats';
import styles from './DashboardPage.module.scss';

export const DashboardPage: React.FC = () => {
  const data = useDashboard();
  const stats = useDashboardStats();
  const user = getAuthUser();
  const { canView } = useDashboardWidgets();

  const firstName = user?.first_name ?? 'there';
  const greeting = getGreeting();
  const todayLabel = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  const totalApprovals = data.approvalItems.reduce((sum, item) => sum + item.count, 0);

  return (
    <div className={styles.page}>
      <div className={styles.greeting}>
        <h1 className={styles.greetingTitle}>
          {greeting}, {firstName}!
        </h1>
        <p className={styles.greetingSubtitle}>{todayLabel}</p>
      </div>

      {/* Setup checklist sits on top until the organisation is fully set up */}
      {canView(DashboardWidget.SETUP_GUIDE) && <SetupGuide />}
      {canView(DashboardWidget.QUICK_ACTIONS) && <QuickActions />}

      {/* Hero: clock-in · today's stats */}
      <div className={styles.heroContainer}>
        <div className={styles.hero}>
          <div className={styles.heroLeft}>
            <ClockInCard />
          </div>
          <div className={styles.heroRight}>
            {canView(DashboardWidget.HERO_STATS) && (
              <div className={styles.statsRow}>
                <StatCard
                  label="Total employees"
                  value={stats.totalEmployees != null ? String(stats.totalEmployees) : '—'}
                  icon={Users}
                  trend={
                    stats.employeeTrend
                      ? {
                          value: stats.employeeTrend,
                          direction: stats.employeeTrend.startsWith('-') ? 'down' : 'up',
                        }
                      : undefined
                  }
                />
                <StatCard
                  label="Attendance"
                  value={stats.attendancePercent ?? '—'}
                  icon={CalendarCheck2}
                  trend={
                    stats.attendanceTrend
                      ? {
                          value: stats.attendanceTrend,
                          direction: stats.attendanceTrend.startsWith('-') ? 'down' : 'up',
                        }
                      : undefined
                  }
                />
                {data.stats.payrollAmount && (
                  <StatCard
                    label="Payroll"
                    value={data.stats.payrollAmount}
                    icon={HandCoins}
                    subtitle="Last payroll run"
                  />
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Dashboard grid */}
      <div className={styles.grid}>
        {canView(DashboardWidget.MY_REQUESTS) && <MyRequestsCard />}
        {canView(DashboardWidget.APPROVAL_REQUESTS) && (
          <ApprovalRequestsCard items={data.approvalItems} totalCount={totalApprovals} />
        )}
        {canView(DashboardWidget.BIRTHDAYS) && <BirthdaysCard />}
        {canView(DashboardWidget.ANNOUNCEMENTS) && (
          <AnnouncementCard todayCount={data.announcementCount} latest={data.latestAnnouncements} />
        )}
        {canView(DashboardWidget.DAILY_ATTENDANCE_REPORT) && <DailyAttendanceReport />}
        {canView(DashboardWidget.EMPLOYEE_DAILY_ATTENDANCE) && <EmployeeDailyAttendanceCard />}
        {canView(DashboardWidget.HOLIDAYS) && <HolidaysCard />}
        {canView(DashboardWidget.NEW_HIRES) && <NewHiresCard />}
      </div>
    </div>
  );
};
