import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

import { apiClient } from '../../../lib/axios';
import * as attendanceFeatureApi from '../api/attendanceApi';
import * as attendanceRootApi from '../../../api/attendance';
import DailyPreviewPage from '../../../pages/attendance/DailyPreviewPage';
import MyAttendancePage from '../../../pages/attendance/MyAttendancePage';
import AttendanceSetupPage from '../../../pages/attendance/setup/AttendanceSetupPage';
import AddManualEntryModal from '../../../components/attendance/AddManualEntryModal';
import { showToast } from '../../ToastFeature/ShowToast';

vi.mock('../../../lib/axios', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('../../ToastFeature/ShowToast', () => ({
  showToast: vi.fn(),
}));

const okResponse = <T,>(data: T) => data as never;

function makeWrapper() {
  const qc = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={qc}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Attendance Feature API, Hooks & Pages', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls attendance feature API and setup API endpoints cleanly', async () => {
    vi.mocked(apiClient.get).mockResolvedValue(okResponse({ success: true, data: {} }));
    vi.mocked(apiClient.post).mockResolvedValue(okResponse({ success: true, data: {} }));
    vi.mocked(apiClient.patch).mockResolvedValue(okResponse({ success: true, data: {} }));
    vi.mocked(apiClient.delete).mockResolvedValue(okResponse({ success: true }));

    await attendanceFeatureApi.getDailyPreview({
      date: '2026-06-15',
      page: 2,
      limit: 10,
      search: 'alice',
    });
    expect(apiClient.get).toHaveBeenCalledWith(
      expect.stringContaining(
        '/attendance/admin/daily-preview?date=2026-06-15&page=2&limit=10&search=alice',
      ),
    );

    await attendanceFeatureApi.getDailyPreview();
    expect(apiClient.get).toHaveBeenCalledWith(
      expect.stringMatching(/\/attendance\/admin\/daily-preview$/),
    );

    await attendanceFeatureApi.checkIn({ employeeId: 'emp-1', notes: 'Morning check in' });
    expect(apiClient.post).toHaveBeenCalledWith(expect.stringContaining('/attendance/check-in'), {
      employeeId: 'emp-1',
      notes: 'Morning check in',
    });

    await attendanceFeatureApi.checkOut({ employeeId: 'emp-1', notes: 'Done' });
    expect(apiClient.post).toHaveBeenCalledWith(expect.stringContaining('/attendance/check-out'), {
      employeeId: 'emp-1',
      notes: 'Done',
    });

    await attendanceFeatureApi.manualEntry({
      employee_id: 'emp-1',
      date: '2026-06-15',
      check_in: '09:00',
      check_out: '18:00',
      attendance_mode: 'OFFICE_IN',
      remote_reason: null,
      notes: 'Forgot badge',
    });
    expect(apiClient.post).toHaveBeenCalledWith(
      expect.stringContaining('/attendance/admin/manual-entry'),
      expect.objectContaining({ employee_id: 'emp-1', attendance_mode: 'OFFICE_IN' }),
    );

    await attendanceRootApi.preCheckCheckIn(12.97, 77.59);
    expect(apiClient.get).toHaveBeenCalledWith(
      expect.stringContaining('/attendance/check-in/pre-check'),
      { params: { latitude: 12.97, longitude: 77.59 } },
    );

    await attendanceRootApi.getTodayAttendance();
    expect(apiClient.get).toHaveBeenCalledWith(expect.stringContaining('/attendance/me/today'));

    await attendanceRootApi.getPeersToday();
    expect(apiClient.get).toHaveBeenCalledWith(
      expect.stringContaining('/attendance/me/peers/today'),
    );

    await attendanceRootApi.getShifts({ page: 1, limit: 20 });
    expect(apiClient.get).toHaveBeenCalledWith(expect.stringContaining('/attendance/shifts'), {
      params: { page: 1, limit: 20 },
    });

    await attendanceRootApi.updateShift('sh-1', { name: 'Updated Day Shift' });
    expect(apiClient.patch).toHaveBeenCalledWith(
      expect.stringContaining('/attendance/shifts/sh-1'),
      { name: 'Updated Day Shift' },
    );

    await attendanceRootApi.deleteShift('sh-1');
    expect(apiClient.delete).toHaveBeenCalledWith(
      expect.stringContaining('/attendance/shifts/sh-1'),
    );

    await attendanceRootApi.assignRuleToDepartments('rule-1', ['dept-1', 'dept-2']);
    expect(apiClient.post).toHaveBeenCalledWith(
      expect.stringContaining('/attendance/rules/rule-1/assign/departments'),
      { department_ids: ['dept-1', 'dept-2'] },
    );

    await attendanceRootApi.assignRuleToEmployees('rule-1', ['emp-1']);
    expect(apiClient.post).toHaveBeenCalledWith(
      expect.stringContaining('/attendance/rules/rule-1/assign/employees'),
      { employee_ids: ['emp-1'] },
    );
  });

  it('renders DailyPreviewPage stats & records, supports search, and opens manual entry modal', async () => {
    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/employees')) {
        return okResponse({
          success: true,
          data: {
            data: [
              { id: 'emp-1', firstName: 'Alice', lastName: 'Johnson', email: 'alice@brello.io' },
            ],
            meta: { total: 1, page: 1, limit: 1000, totalPages: 1 },
          },
        });
      }
      return okResponse({
        success: true,
        data: {
          summary: {
            present: 14,
            absent: 2,
            late: 3,
            half_day: 1,
            on_leave: 1,
            missed_checkout: 0,
            office_in: 10,
            remote_in: 4,
            geo_violations: 0,
          },
          items: [
            {
              attendance_id: 'att-1',
              employee: {
                employee_id: 'emp-1',
                name: 'Alice Johnson',
                emp_code: 'EMP-001',
                department: 'Engineering',
              },
              date: '2026-06-15',
              shift: { shift_name: 'General' },
              check_in: '09:00',
              check_out: '17:30',
              worked_hours: '8h 30m',
              attendance_mode: 'OFFICE_IN',
              attendance_status: 'PRESENT',
              geo_status: 'INSIDE',
              distance_from_office_meters: 25,
              source: 'WEB',
              remote_reason: null,
              notes: 'On time',
            },
          ],
          pagination: { page: 1, limit: 20, total: 1 },
        },
      });
    });

    const Wrapper = makeWrapper();
    render(
      <Wrapper>
        <DailyPreviewPage />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByText('Alice Johnson')).toBeInTheDocument();
    });

    expect(screen.getByText('14')).toBeInTheDocument();
    expect(screen.getByText('Present')).toBeInTheDocument();
    expect(screen.getByText('8h 30m')).toBeInTheDocument();
    expect(screen.getByText('On time')).toBeInTheDocument();

    const searchInput = screen.getByPlaceholderText('Search employees...');
    fireEvent.change(searchInput, { target: { value: 'Alice' } });

    await waitFor(() => {
      expect(apiClient.get).toHaveBeenCalledWith(expect.stringContaining('search=Alice'));
    });

    fireEvent.click(screen.getByRole('button', { name: /Add manual entry/i }));
    await waitFor(() => {
      expect(screen.getByText('Add Manual Entry')).toBeInTheDocument();
    });
  });

  it('validates and submits AddManualEntryModal successfully', async () => {
    vi.mocked(apiClient.get).mockResolvedValue(
      okResponse({
        success: true,
        data: {
          data: [
            { id: 'emp-1', firstName: 'Alice', lastName: 'Johnson', email: 'alice@brello.io' },
          ],
          meta: { total: 1, page: 1, limit: 1000, totalPages: 1 },
        },
      }),
    );
    vi.mocked(apiClient.post).mockResolvedValue(
      okResponse({ success: true, data: { id: 'att-9' } }),
    );
    const onClose = vi.fn();

    const Wrapper = makeWrapper();
    render(
      <Wrapper>
        <AddManualEntryModal isOpen={true} onClose={onClose} />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Select Employee/i })).not.toBeDisabled();
    });

    // Trigger validation errors before filling required fields
    fireEvent.click(screen.getByRole('button', { name: /Save Entry/i }));
    await waitFor(() => {
      expect(screen.getByText('Employee is required')).toBeInTheDocument();
      expect(screen.getByText('Date is required')).toBeInTheDocument();
    });
    expect(showToast).toHaveBeenCalledWith('Please correct validation errors', 'error');

    // Fill required fields & switch to Remote mode
    fireEvent.click(screen.getByRole('button', { name: /Select Employee/i }));
    fireEvent.click(screen.getByText('Alice Johnson'));

    const dateInput = document.querySelector('input[type="date"]') as HTMLInputElement;
    fireEvent.change(dateInput, { target: { value: '2026-06-15' } });

    fireEvent.click(screen.getByText('Remote'));
    fireEvent.change(screen.getByPlaceholderText('Enter reason for remote work...'), {
      target: { value: 'Client visit' },
    });
    fireEvent.change(
      screen.getByPlaceholderText('Add supporting notes for this attendance update...'),
      { target: { value: 'Approved by lead' } },
    );

    fireEvent.click(screen.getByRole('button', { name: /Save Entry/i }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        expect.stringContaining('/attendance/admin/manual-entry'),
        {
          employee_id: 'emp-1',
          date: '2026-06-15',
          check_in: '09:00',
          check_out: '17:35',
          attendance_mode: 'REMOTE_IN',
          remote_reason: 'Client visit',
          notes: 'Approved by lead',
        },
      );
    });

    expect(showToast).toHaveBeenCalledWith('Manual entry saved successfully', 'success');
    expect(onClose).toHaveBeenCalled();
  });

  it('renders AttendanceSetupPage and switches between setup tabs', async () => {
    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/attendance/shifts')) {
        return okResponse({
          success: true,
          data: {
            data: [
              {
                id: 'sh-1',
                name: 'General Shift',
                start_time: '09:00',
                end_time: '18:00',
                full_day_hours: 8,
                status: 'ACTIVE',
              },
            ],
          },
        });
      }
      if (url.includes('/attendance/weekly-offs')) {
        return okResponse({
          success: true,
          data: {
            data: [
              {
                id: 'wo-1',
                name: 'Weekend Off',
                days: ['SUNDAY'],
                saturday_rule: 'EVEN_OFF',
                status: 'ACTIVE',
              },
            ],
          },
        });
      }
      if (url.includes('/attendance/rules')) {
        return okResponse({
          success: true,
          data: {
            data: [
              {
                id: 'r-1',
                name: 'Standard Rule',
                shift_id: 'sh-1',
                weekly_off_id: 'wo-1',
                shift: { name: 'General Shift' },
                weekly_off: { name: 'Weekend Off' },
                status: 'ACTIVE',
              },
            ],
          },
        });
      }
      return okResponse({ success: true, data: { data: [] } });
    });

    const Wrapper = makeWrapper();
    render(
      <Wrapper>
        <AttendanceSetupPage />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByText('General Shift')).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /Create shift/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /2\. Weekly Offs/i }));
    await waitFor(() => {
      expect(screen.getByText('Weekend Off')).toBeInTheDocument();
      expect(screen.getByText('Sunday, 2nd & 4th Saturdays off')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /3\. Rules/i }));
    await waitFor(() => {
      expect(screen.getByText('Standard Rule')).toBeInTheDocument();
    });
  });

  it('renders MyAttendancePage week summary, history, and correction request modal', async () => {
    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/attendance/me/today')) {
        return okResponse({
          success: true,
          data: {
            attendance_id: null,
            attendance_session_id: null,
            date: '2026-06-15',
            attendance_mode: null,
            attendance_status: 'NOT_CHECKED_IN',
            check_in_time: null,
            check_out_time: null,
            worked_duration_live: '00:00:00',
            live_session: false,
            geo_fencing_enabled: false,
            shift: { shift_name: 'General Shift', start_time: '09:00', end_time: '18:00' },
            office: { office_name: 'HQ' },
          },
        });
      }
      if (url.includes('/attendance/me/week')) {
        return okResponse({
          success: true,
          data: {
            present_count: 3,
            workday_count: 5,
            days: [
              {
                date: '2026-06-15',
                day_label: 'M',
                status: 'PRESENT',
                worked_hours: '08:15',
                check_in: '09:00 AM',
                check_out: '05:15 PM',
                is_today: true,
                is_weekend: false,
              },
            ],
          },
        });
      }
      if (url.includes('/attendance/me/history')) {
        return okResponse({
          success: true,
          data: {
            items: [
              {
                attendance_id: 'att-1',
                date: '2026-06-14',
                check_in: '09:05 AM',
                check_out: '11:59 PM',
                worked_hours: '14:54',
                attendance_mode: 'OFFICE_IN',
                attendance_status: 'PRESENT',
                shift: 'General Shift',
                remote_reason: null,
                office_name: 'HQ',
                check_in_location: 'HQ',
                auto_checkout_session_id: 'ses-auto-1',
                auto_checkout_at: '2026-06-14T18:29:00.000Z',
              },
            ],
            pagination: { page: 1, limit: 15, total: 1 },
          },
        });
      }
      if (url.includes('/attendance/me/correction-requests')) {
        return okResponse({ success: true, data: { data: [], total: 0 } });
      }
      if (url.includes('/attendance/me/team/today')) {
        return okResponse({ success: true, data: { loggedIn: [], notLoggedIn: [] } });
      }
      return okResponse({ success: true, data: {} });
    });
    vi.mocked(apiClient.post).mockResolvedValue(
      okResponse({ success: true, data: { id: 'cor-1' } }),
    );

    const Wrapper = makeWrapper();
    render(
      <Wrapper>
        <MyAttendancePage />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByText(/3 \/ 5 workdays present/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Request Correction/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Request Correction/i }));
    fireEvent.change(screen.getByLabelText(/Reason/i), {
      target: { value: 'Left the office at 6:15 PM cleanly' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit Request/i }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        expect.stringContaining('/attendance/me/correction-requests'),
        expect.objectContaining({
          attendance_session_id: 'ses-auto-1',
          employee_reason: 'Left the office at 6:15 PM cleanly',
        }),
      );
    });
  });
});
