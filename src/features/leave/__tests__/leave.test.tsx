import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'react-toastify';

import { apiClient } from '../../../lib/axios';
import { getEmployeeLeaveBalance } from '../api/leaveBalanceApi';
import { leaveRequestApi } from '../api/leaveRequestApi';
import * as leaveConfigApi from '../../../api/leaveConfig';
import { ApplyLeaveModal } from '../components/ApplyLeaveModal/ApplyLeaveModal';
import EmployeeLeavePage from '../../../pages/leave/EmployeeLeavePage';
import LeaveConfigPage from '../../../pages/leave/LeaveConfigPage';

vi.mock('../../../lib/axios', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('react-toastify', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('react-leaflet', () => ({
  Tooltip: ({ children }: { children: React.ReactNode }) => <>{children}</>,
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

describe('Leave Feature API, Components & Pages', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('calls leave balance, leave request, and leave config API endpoints cleanly', async () => {
    vi.mocked(apiClient.get).mockResolvedValue(okResponse({ success: true, data: {} }));
    vi.mocked(apiClient.post).mockResolvedValue(okResponse({ success: true, data: {} }));
    vi.mocked(apiClient.put).mockResolvedValue(okResponse({ success: true, data: {} }));

    await getEmployeeLeaveBalance('emp-1');
    expect(apiClient.get).toHaveBeenCalledWith('/leave-balances/employee/emp-1');

    await leaveRequestApi.createDraft({
      leave_type_id: 'lt-1',
      from_date: '2026-06-15',
      to_date: '2026-06-16',
      reason: 'Family event',
    });
    expect(apiClient.post).toHaveBeenCalledWith(
      '/leave-requests',
      expect.objectContaining({ leave_type_id: 'lt-1', reason: 'Family event' }),
    );

    await leaveRequestApi.submitDraft('req-1');
    expect(apiClient.post).toHaveBeenCalledWith('/leave-requests/req-1/submit');

    await leaveRequestApi.validate({
      leave_type_id: 'lt-1',
      from_date: '2026-06-15',
      to_date: '2026-06-15',
      reason: 'Check',
    });
    expect(apiClient.post).toHaveBeenCalledWith(
      '/leave-requests/validate',
      expect.objectContaining({ leave_type_id: 'lt-1' }),
    );

    await leaveRequestApi.listMine({ status: 'PENDING_APPROVAL', page: 1, limit: 10 });
    expect(apiClient.get).toHaveBeenCalledWith('/leave-requests/me', {
      params: { status: 'PENDING_APPROVAL', page: 1, limit: 10 },
    });

    await leaveRequestApi.cancelMine('req-1', 'Plans changed');
    expect(apiClient.post).toHaveBeenCalledWith('/leave-requests/req-1/cancel', {
      reason: 'Plans changed',
    });

    await leaveConfigApi.getCurrentLeaveConfig();
    expect(apiClient.get).toHaveBeenCalledWith(expect.stringContaining('/leave-configs/current'));

    await leaveConfigApi.createLeaveConfigDraft({ totalLeave: 24 });
    expect(apiClient.post).toHaveBeenCalledWith(expect.stringContaining('/leave-configs'), {
      totalLeave: 24,
    });

    await leaveConfigApi.updateLeaveConfig('cfg-1', { totalLeave: 20 });
    expect(apiClient.put).toHaveBeenCalledWith(expect.stringContaining('/leave-configs/cfg-1'), {
      totalLeave: 20,
    });

    await leaveConfigApi.activateLeaveConfig('cfg-1');
    expect(apiClient.post).toHaveBeenCalledWith(
      expect.stringContaining('/leave-configs/cfg-1/activate'),
    );
  });

  it('renders EmployeeLeavePage balances, empty state, and request actions (submit & cancel)', async () => {
    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/leave-balances/me')) {
        return okResponse({
          data: {
            employee_id: 'emp-1',
            leave_year: 2026,
            leave_cycle: { start: '2026-01-01', end: '2026-12-31' },
            total_allocated: 18,
            total_available: 12,
            balances: [
              {
                id: 'bal-1',
                leave_type_id: 'lt-casual',
                leave_type_code: 'CL',
                leave_type_name: 'Casual Leave',
                is_unlimited: false,
                allocated_days: 12,
                used_days: 2,
                pending_days: 0,
                available_days: 10,
              },
              {
                id: 'bal-2',
                leave_type_id: 'lt-unpaid',
                leave_type_code: 'LOP',
                leave_type_name: 'Loss of Pay',
                is_unlimited: true,
                allocated_days: null,
                used_days: 0,
                pending_days: 0,
                available_days: null,
              },
            ],
          },
        });
      }
      return okResponse({
        data: {
          success: true,
          data: [],
          pagination: { page: 1, limit: 10, total: 0 },
        },
      });
    });

    const Wrapper1 = makeWrapper();
    const { unmount } = render(
      <Wrapper1>
        <EmployeeLeavePage />
      </Wrapper1>,
    );

    await waitFor(() => {
      expect(screen.getByText('Casual Leave')).toBeInTheDocument();
      expect(screen.getByText('No leave requests yet')).toBeInTheDocument();
    });
    expect(screen.getByText('10')).toBeInTheDocument();
    expect(screen.getByText('∞')).toBeInTheDocument();

    // A balance card opens Apply with that leave type already chosen
    fireEvent.click(screen.getByRole('button', { name: 'Apply for Casual Leave' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /^Apply$/ })).toBeInTheDocument();
      expect((screen.getAllByRole('combobox')[0] as HTMLSelectElement).value).toBe('lt-casual');
    });
    expect(screen.queryByRole('button', { name: /Save draft/i })).not.toBeInTheDocument();
    unmount();

    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/leave-balances/me')) {
        return okResponse({ data: { balances: [] } });
      }
      return okResponse({
        data: {
          success: true,
          data: [
            {
              id: 'req-draft',
              employee_id: 'emp-1',
              leave_type_id: 'lt-casual',
              from_date: '2026-06-20',
              to_date: '2026-06-21',
              total_days: 2,
              reason: 'Summer break',
              status: 'DRAFT',
              created_at: '2026-06-01',
            },
            {
              id: 'req-pending',
              employee_id: 'emp-1',
              leave_type_id: 'lt-casual',
              from_date: '2026-06-25',
              to_date: '2026-06-25',
              total_days: 1,
              reason: 'Doctor visit',
              status: 'PENDING_APPROVAL',
              created_at: '2026-06-02',
            },
          ],
          pagination: { page: 1, limit: 10, total: 2 },
        },
      });
    });
    vi.mocked(apiClient.post).mockResolvedValue(okResponse({ data: { success: true } }));

    const Wrapper2 = makeWrapper();
    render(
      <Wrapper2>
        <EmployeeLeavePage />
      </Wrapper2>,
    );

    await waitFor(() => {
      expect(screen.getByText('Summer break')).toBeInTheDocument();
      expect(screen.getByText('Doctor visit')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTitle('Submit for approval'));
    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith('/leave-requests/req-draft/submit');
    });
    expect(toast.success).toHaveBeenCalledWith('Leave request submitted for approval');

    fireEvent.click(screen.getByTitle('Cancel request'));
    await waitFor(() => {
      expect(screen.getByText('Cancel this request?')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Yes, cancel it' }));
    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith('/leave-requests/req-pending/cancel', {
        reason: 'Cancelled by employee',
      });
    });
    expect(toast.success).toHaveBeenCalledWith('Leave request cancelled');
  });

  it('validates and submits ApplyLeaveModal with half-day selection', async () => {
    vi.mocked(apiClient.get).mockResolvedValue(
      okResponse({
        data: {
          balances: [
            {
              id: 'bal-1',
              leave_type_id: 'lt-casual',
              leave_type_code: 'CL',
              leave_type_name: 'Casual Leave',
              is_unlimited: false,
              allocated_days: 12,
              used_days: 2,
              pending_days: 0,
              available_days: 10,
            },
          ],
        },
      }),
    );
    vi.mocked(apiClient.post).mockResolvedValue(okResponse({ data: { id: 'req-new' } }));
    const onClose = vi.fn();

    const Wrapper = makeWrapper();
    render(
      <Wrapper>
        <ApplyLeaveModal isOpen={true} onClose={onClose} />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByText('Casual Leave (10 available)')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /^Apply$/ }));
    await waitFor(() => {
      expect(screen.getByText('Leave type is required')).toBeInTheDocument();
      expect(screen.getByText('Start date is required')).toBeInTheDocument();
      expect(screen.getByText('End date is required')).toBeInTheDocument();
      expect(screen.getByText('Reason must be at least 5 characters')).toBeInTheDocument();
    });

    const selects = screen.getAllByRole('combobox');
    fireEvent.change(selects[0], { target: { value: 'lt-casual' } });

    const dateButtons = screen.getAllByRole('button', { name: /Select date/i });
    fireEvent.click(dateButtons[0]);
    fireEvent.click(screen.getByText('15'));

    fireEvent.click(dateButtons[1]);
    fireEvent.click(screen.getByText('15'));

    fireEvent.click(screen.getByRole('checkbox'));
    await waitFor(() => {
      expect(screen.getByText('First half (morning)')).toBeInTheDocument();
    });

    const updatedSelects = screen.getAllByRole('combobox');
    fireEvent.change(updatedSelects[1], { target: { value: 'FIRST_HALF' } });

    const reasonInput = document.querySelector('textarea') as HTMLTextAreaElement;
    fireEvent.change(reasonInput, { target: { value: 'Personal errand' } });

    fireEvent.click(screen.getByRole('button', { name: /^Apply$/ }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        '/leave-requests',
        expect.objectContaining({
          leave_type_id: 'lt-casual',
          reason: 'Personal errand',
          is_half_day: true,
          half_day_slot: 'FIRST_HALF',
        }),
      );
    });
    expect(toast.success).toHaveBeenCalledWith('Leave request submitted for approval');
    expect(onClose).toHaveBeenCalled();
  });

  it('renders LeaveConfigPage, derives total leave from types, and confirms removing a saved type', async () => {
    vi.mocked(apiClient.get).mockResolvedValue(
      okResponse({
        data: {
          id: 'cfg-1',
          total_leave: 24,
          rules: {
            approval_required: true,
            max_per_month: 3,
            allow_half_day: true,
            allow_backdated: true,
            max_backdated_days: 5,
            sandwich_rule: false,
          },
          leave_types: [
            {
              id: 'lt-1',
              name: 'Casual Leave',
              days: 12,
              accrual: 'monthly',
              allow_half_day: true,
            },
            { id: 'lt-2', name: 'Sick Leave', days: 12, accrual: 'yearly', allow_half_day: true },
          ],
        },
      }),
    );
    vi.mocked(apiClient.put).mockResolvedValue(okResponse({ data: { id: 'cfg-1' } }));
    vi.mocked(apiClient.post).mockResolvedValue(okResponse({ data: { id: 'cfg-1' } }));

    const Wrapper = makeWrapper();
    render(
      <Wrapper>
        <LeaveConfigPage />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByText('Leave settings')).toBeInTheDocument();
      expect(screen.getByText('Total: 24 days a year')).toBeInTheDocument();
    });
    // There is no separate "total leave" field to keep in sync any more
    expect(screen.queryByText('Allow Half Day')).not.toBeInTheDocument();

    // Save valid configuration
    fireEvent.click(screen.getByRole('button', { name: /^Save$/i }));

    await waitFor(() => {
      expect(apiClient.put).toHaveBeenCalledWith(
        expect.stringContaining('/leave-configs/cfg-1'),
        expect.objectContaining({ totalLeave: 24 }),
      );
      expect(apiClient.post).toHaveBeenCalledWith(
        expect.stringContaining('/leave-configs/cfg-1/activate'),
      );
    });
    expect(toast.success).toHaveBeenCalledWith('Leave configuration saved successfully');

    // Changing a type's days changes the total, which is saved with it
    const [casualDays] = screen.getAllByDisplayValue('12');
    fireEvent.change(casualDays, { target: { value: '15' } });
    await waitFor(() => {
      expect(screen.getByText('Total: 27 days a year')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /^Save$/i }));
    await waitFor(() => {
      expect(apiClient.put).toHaveBeenLastCalledWith(
        expect.stringContaining('/leave-configs/cfg-1'),
        expect.objectContaining({ totalLeave: 27 }),
      );
    });

    // Removing a saved type asks first
    fireEvent.click(screen.getAllByRole('button', { name: 'Remove leave type' })[0]);
    await waitFor(() => {
      expect(screen.getByText('Remove this leave type?')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    await waitFor(() => {
      expect(screen.getByText('Total: 12 days a year')).toBeInTheDocument();
    });
  });
});
