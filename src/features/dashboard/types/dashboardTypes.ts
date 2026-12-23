export interface BirthdayEmployee {
  id: string;
  name: string;
  empId: string;
  avatar?: string;
  birthDay: number;
}

export interface NewHire {
  id: string;
  name: string;
  department: string;
  avatar?: string;
  joiningDate: string;
}

export interface Holiday {
  id: string;
  name: string;
  dayOfWeek: string;
  date: number;
}

export interface ApprovalItem {
  label: string;
  count: number;
  iconType: 'leave' | 'attendance' | 'reimbursement';
  path: string;
}

export interface AnnouncementPreview {
  id: string;
  title: string;
  publishedAt?: string | null;
}

export interface DashboardStats {
  totalEmployees: number;
  employeeTrend: string;
  attendancePercent: string;
  attendanceTrend: string;
  /** Net (or gross) total of the latest payroll run; null when hidden or unavailable. */
  payrollAmount: string | null;
}

export interface DashboardData {
  stats: DashboardStats;
  approvalItems: ApprovalItem[];
  birthdays: BirthdayEmployee[];
  announcementCount: number;
  /** The latest few published announcements, newest first. */
  latestAnnouncements: AnnouncementPreview[];
  holidays: Holiday[];
  holidayCount: number;
  newHires: NewHire[];
  shiftTime: string;
  shiftDay: string;
}
