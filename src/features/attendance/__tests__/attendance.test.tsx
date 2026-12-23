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
import { ManualEntryDrawer } from '../components/ManualEntryDrawer';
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

// MultiSelect measures its tags; jsdom has no ResizeObserver
if (!('ResizeObserver' in globalThis)) {
  (globalThis as Record<string, unknown>).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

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
    // "Present" is both a stat-card filter and the row's status
    expect(screen.getAllByText('Present')).toHaveLength(2);
    expect(screen.getByText('8h 30m')).toBeInTheDocument();
    expect(screen.getByText('On time')).toBeInTheDocument();

    const searchInput = screen.getByPlaceholderText('Search employees...');
    fireEvent.change(searchInput, { target: { value: 'Alice' } });

    await waitFor(() => {
      expect(apiClient.get).toHaveBeenCalledWith(expect.stringContaining('search=Alice'));
    });

    // Stat cards filter the list by status
    fireEvent.click(screen.getByRole('button', { name: /Absent/i }));
    await waitFor(() => {
      expect(apiClient.get).toHaveBeenCalledWith(
        expect.stringContaining('attendance_status=ABSENT'),
      );
    });
    expect(screen.getByRole('button', { name: /Absent/i })).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByRole('button', { name: /Add manual entry/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Add manual entry' })).toBeInTheDocument();
    });
    // The date being viewed is pre-filled
    const dateInput = document.querySelector('#manual-entry-date') as HTMLInputElement;
    expect(dateInput.value).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('edits and deletes a record from the daily view row menu', async () => {
    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/attendance/shifts')) {
        return okResponse({ success: true, data: { data: [] } });
      }
      return okResponse({
        success: true,
        data: {
          summary: {
            present: 1,
            absent: 0,
            late: 0,
            half_day: 0,
            on_leave: 0,
            missed_checkout: 0,
            office_in: 1,
            remote_in: 0,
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
              shift: null,
              check_in: '09:05 AM',
              check_out: '06:10 PM',
              worked_hours: '9:05',
              attendance_mode: 'OFFICE_IN',
              attendance_status: 'PRESENT',
              geo_status: null,
              distance_from_office_meters: null,
              source: 'WEB',
              remote_reason: null,
              notes: null,
            },
          ],
          pagination: { page: 1, limit: 20, total: 1 },
        },
      });
    });
    vi.mocked(apiClient.put).mockResolvedValue(okResponse({ success: true, data: {} }));
    vi.mocked(apiClient.delete).mockResolvedValue(okResponse({ success: true }));

    const Wrapper = makeWrapper();
    render(
      <Wrapper>
        <DailyPreviewPage />
      </Wrapper>,
    );

    await waitFor(() => expect(screen.getByText('Alice Johnson')).toBeInTheDocument());

    // Row click opens the record for editing, times converted to 24h
    fireEvent.click(screen.getByText('Alice Johnson'));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Edit attendance' })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Save changes/i }));
    await waitFor(() => {
      expect(apiClient.put).toHaveBeenCalledWith(
        expect.stringContaining('/attendance/admin/att-1'),
        expect.objectContaining({ check_in: '09:05', check_out: '18:10' }),
      );
    });

    fireEvent.click(screen.getByRole('button', { name: /Actions for Alice Johnson/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => {
      expect(screen.getByText('Delete attendance record?')).toBeInTheDocument();
    });
    const deleteButtons = screen.getAllByRole('button', { name: 'Delete' });
    fireEvent.click(deleteButtons[deleteButtons.length - 1]);
    await waitFor(() => {
      expect(apiClient.delete).toHaveBeenCalledWith(
        expect.stringContaining('/attendance/admin/att-1'),
      );
    });
  });

  it('validates and submits the manual entry drawer with shift times pre-filled', async () => {
    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/attendance/shifts')) {
        return okResponse({
          success: true,
          data: {
            data: [
              {
                id: 'sh-1',
                name: 'General',
                start_time: '09:30',
                end_time: '18:30',
                status: 'ACTIVE',
              },
            ],
          },
        });
      }
      return okResponse({
        success: true,
        data: {
          data: [
            { id: 'emp-1', firstName: 'Alice', lastName: 'Johnson', email: 'alice@brello.io' },
          ],
          meta: { total: 1, page: 1, limit: 1000, totalPages: 1 },
        },
      });
    });
    vi.mocked(apiClient.post).mockResolvedValue(
      okResponse({ success: true, data: { id: 'att-9' } }),
    );
    const onClose = vi.fn();

    const Wrapper = makeWrapper();
    render(
      <Wrapper>
        <ManualEntryDrawer isOpen={true} onClose={onClose} />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Select Employee/i })).not.toBeDisabled();
    });

    await waitFor(() => {
      expect(screen.getByText(/pre-filled from the General shift/i)).toBeInTheDocument();
    });

    // Trigger validation errors before filling required fields
    fireEvent.click(screen.getByRole('button', { name: /Save entry/i }));
    await waitFor(() => {
      expect(screen.getByText('Employee is required')).toBeInTheDocument();
      expect(screen.getByText('Date is required')).toBeInTheDocument();
    });
    expect(showToast).toHaveBeenCalledWith('Please correct validation errors', 'error');

    // Fill required fields & switch to Remote mode
    fireEvent.click(screen.getByRole('button', { name: /Select Employee/i }));
    fireEvent.click(screen.getByText('Alice Johnson'));

    const dateInput = document.querySelector('#manual-entry-date') as HTMLInputElement;
    fireEvent.change(dateInput, { target: { value: '2026-06-15' } });

    fireEvent.click(screen.getByText('Remote'));
    fireEvent.change(screen.getByPlaceholderText('Enter reason for remote work...'), {
      target: { value: 'Client visit' },
    });
    fireEvent.change(
      screen.getByPlaceholderText('Add supporting notes for this attendance update...'),
      { target: { value: 'Approved by lead' } },
    );

    fireEvent.click(screen.getByRole('button', { name: /Save entry/i }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        expect.stringContaining('/attendance/admin/manual-entry'),
        {
          employee_id: 'emp-1',
          date: '2026-06-15',
          check_in: '09:30',
          check_out: '18:30',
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

    // Default view: one list of policies with hours and days off
    await waitFor(() => {
      expect(screen.getByText('Standard Rule')).toBeInTheDocument();
      expect(screen.getByText('09:00–18:00')).toBeInTheDocument();
      expect(screen.getByText('2nd & 4th Sat, Sun off')).toBeInTheDocument();
    });

    // The separate screens are still reachable under Advanced
    fireEvent.click(screen.getByRole('button', { name: /Advanced/i }));
    await waitFor(() => {
      expect(screen.getByText('General Shift')).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /Create shift/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Weekly offs/i }));
    await waitFor(() => {
      expect(screen.getByText('Weekend Off')).toBeInTheDocument();
      expect(screen.getByText('Sunday, 2nd & 4th Saturdays off')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('tab', { name: /Rules/i }));
    await waitFor(() => {
      expect(screen.getByText('Standard Rule')).toBeInTheDocument();
    });
  });

  it('creates a whole attendance policy from one drawer', async () => {
    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/attendance/')) {
        return okResponse({ success: true, data: { data: [] } });
      }
      return okResponse({ success: true, data: { data: [] } });
    });
    vi.mocked(apiClient.post).mockImplementation(async (url: string) => {
      if (url.endsWith('/attendance/shifts'))
        return okResponse({ success: true, data: { id: 'sh-9' } });
      if (url.endsWith('/attendance/weekly-offs'))
        return okResponse({ success: true, data: { id: 'wo-9' } });
      if (url.endsWith('/attendance/rules'))
        return okResponse({ success: true, data: { id: 'r-9' } });
      return okResponse({ success: true, data: {} });
    });

    const Wrapper = makeWrapper();
    render(
      <Wrapper>
        <AttendanceSetupPage />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByText('No attendance policy yet')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /New policy/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'New attendance policy' })).toBeInTheDocument();
    });

    // Suggested defaults (9–6, Mon–Fri, Saturday off) are enough to save
    // The drawer's button (the empty state has one with the same label behind it)
    const createButtons = screen.getAllByRole('button', { name: /^Create policy$/i });
    fireEvent.click(createButtons[createButtons.length - 1]);

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        expect.stringContaining('/attendance/rules'),
        expect.objectContaining({ name: 'Standard', shift_id: 'sh-9', weekly_off_id: 'wo-9' }),
      );
    });
    expect(apiClient.post).toHaveBeenCalledWith(
      expect.stringContaining('/attendance/shifts'),
      expect.objectContaining({
        start_time: '09:00',
        end_time: '18:00',
        full_day_hours: 9,
        is_night_shift: false,
      }),
    );
    expect(apiClient.post).toHaveBeenCalledWith(
      expect.stringContaining('/attendance/weekly-offs'),
      expect.objectContaining({
        working_days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
        saturday_rule: 'ALL_OFF',
      }),
    );
    expect(showToast).toHaveBeenCalledWith('Attendance policy created', 'success');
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
      expect(screen.getByRole('button', { name: /Fix this day/i })).toBeInTheDocument();
    });
    // Status is shown in words, not the raw enum
    expect(screen.getAllByText('Present').length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: /Fix this day/i }));
    fireEvent.change(screen.getByLabelText(/Reason/i), {
      target: { value: 'Left the office at 6:15 PM cleanly' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Send for approval/i }));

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
  it('lets an employee fix an absent day with times pre-filled from the shift', async () => {
    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/attendance/me/history')) {
        return okResponse({
          success: true,
          data: {
            items: [
              {
                attendance_id: 'att-abs',
                date: '2026-06-12',
                check_in: null,
                check_out: null,
                worked_hours: '00:00',
                attendance_mode: null,
                attendance_status: 'ABSENT',
                shift: 'General',
                remote_reason: null,
                office_name: null,
                check_in_location: null,
                auto_checkout_session_id: null,
                auto_checkout_at: null,
                check_in_at: null,
                check_out_at: null,
                shift_start_time: '09:30',
                shift_end_time: '18:30',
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
      okResponse({ success: true, data: { id: 'cor-2' } }),
    );

    const Wrapper = makeWrapper();
    render(
      <Wrapper>
        <MyAttendancePage />
      </Wrapper>,
    );

    fireEvent.click(await screen.findByRole('button', { name: /Fix this day/i }));
    expect(screen.getByLabelText('Check-in')).toHaveValue('09:30');
    expect(screen.getByLabelText('Check-out')).toHaveValue('18:30');
    fireEvent.change(screen.getByLabelText(/Reason/i), {
      target: { value: 'Biometric device was down all day' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Send for approval/i }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        expect.stringContaining('/attendance/me/correction-requests'),
        expect.objectContaining({
          correction_type: 'ABSENT',
          date: '2026-06-12',
          requested_check_in_at: new Date(2026, 5, 12, 9, 30).toISOString(),
          requested_check_out_at: new Date(2026, 5, 12, 18, 30).toISOString(),
          employee_reason: 'Biometric device was down all day',
        }),
      );
    });
  });
});
