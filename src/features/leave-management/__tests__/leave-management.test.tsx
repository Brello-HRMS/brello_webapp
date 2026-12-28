import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

import { apiClient } from '../../../lib/axios';
import * as leaveRequestsApi from '../../../api/leaveRequests';
import * as leaveBalancesApi from '../../../api/leaveBalances';
import LeaveRequestsPage from '../../../pages/attendance/LeaveRequestsPage';
import LeaveManagementPage from '../../../pages/attendance/LeaveManagementPage';
import { RequestDetailsModal } from '../components/RequestDetailsModal';
import { EmployeeBalanceModal } from '../components/EmployeeBalanceModal';
import { LeaveRequestsListView } from '../components/LeaveRequestsListView';
import { showToast } from '../../ToastFeature/ShowToast';
import { LeaveRequestStatus, SortOrder } from '../../../types/leaveRequest';

vi.mock('../../../lib/axios', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('../../ToastFeature/ShowToast', () => ({ showToast: vi.fn() }));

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

describe('Leave Management Feature API, Components & Pages', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls leave-requests and leave-balances admin API endpoints cleanly', async () => {
    vi.mocked(apiClient.get).mockResolvedValue(okResponse({ data: {} }));
    vi.mocked(apiClient.post).mockResolvedValue(okResponse({ data: {} }));
    vi.mocked(apiClient.patch).mockResolvedValue(okResponse({ data: {} }));

    await leaveRequestsApi.getLeaveRequests({ page: 1, limit: 10, search: 'maya' });
    expect(apiClient.get).toHaveBeenCalledWith('/leave-requests', {
      params: { page: 1, limit: 10, search: 'maya' },
    });

    await leaveRequestsApi.getPendingApprovals({ page: 1, limit: 5 });
    expect(apiClient.get).toHaveBeenCalledWith('/leave-requests/pending-approval', {
      params: { page: 1, limit: 5 },
    });

    await leaveRequestsApi.getLeaveRequestDetails('req-1');
    expect(apiClient.get).toHaveBeenCalledWith('/leave-requests/req-1');

    await leaveRequestsApi.approveLeaveRequest('req-1', 'Approved');
    expect(apiClient.post).toHaveBeenCalledWith('/leave-requests/req-1/approve', {
      comment: 'Approved',
    });

    await leaveRequestsApi.rejectLeaveRequest('req-1', 'Insufficient coverage');
    expect(apiClient.post).toHaveBeenCalledWith('/leave-requests/req-1/reject', {
      rejection_reason: 'Insufficient coverage',
    });

    await leaveBalancesApi.listLeaveBalances({
      leave_year: 2026,
      page: 1,
      limit: 10,
      sort_order: SortOrder.ASC,
    });
    expect(apiClient.get).toHaveBeenCalledWith(expect.stringContaining('/leave-balances'), {
      params: { leave_year: 2026, page: 1, limit: 10, sort_order: 'ASC' },
    });

    await leaveBalancesApi.getLeaveBalanceLedger('bal-1', { page: 1, limit: 20 });
    expect(apiClient.get).toHaveBeenCalledWith(
      expect.stringContaining('/leave-balances/bal-1/ledger'),
      { params: { page: 1, limit: 20 } },
    );

    await leaveBalancesApi.adjustLeaveBalance('bal-1', {
      direction: 'CREDIT',
      days: 2,
      reason: 'Comp off',
    });
    expect(apiClient.patch).toHaveBeenCalledWith(
      expect.stringContaining('/leave-balances/bal-1/adjust'),
      { direction: 'CREDIT', days: 2, reason: 'Comp off' },
    );

    await leaveBalancesApi.recomputeLeaveBalance('bal-1');
    expect(apiClient.post).toHaveBeenCalledWith(
      expect.stringContaining('/leave-balances/bal-1/recompute'),
    );

    await leaveBalancesApi.updateLeaveBalance('bal-1', {
      allocated_days: 15,
      reason: 'Annual correction',
    });
    expect(apiClient.patch).toHaveBeenCalledWith(expect.stringContaining('/leave-balances/bal-1'), {
      allocated_days: 15,
      reason: 'Annual correction',
    });
  });

  it('renders LeaveRequestsPage, searches, opens RequestDetailsModal, and approves/rejects', async () => {
    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url === '/leave-requests') {
        return okResponse({
          data: {
            data: [
              {
                id: 'req-1',
                employee_id: 'emp-1',
                employee_code: 'EMP-101',
                employee_name: 'Maya Patel',
                department_name: 'Engineering',
                leave_type_name: 'Casual Leave',
                from_date: '2026-06-18',
                to_date: '2026-06-19',
                total_days: 2,
                status: LeaveRequestStatus.PENDING,
                reason: 'Family trip',
                manager_note: null,
                submitted_at: '2026-06-10T10:00:00.000Z',
              },
              {
                id: 'req-2',
                employee_id: 'emp-2',
                employee_code: 'EMP-102',
                employee_name: 'Liam Chen',
                department_name: 'Design',
                leave_type_name: 'Sick Leave',
                from_date: '2026-06-12',
                to_date: '2026-06-12',
                total_days: 1,
                status: LeaveRequestStatus.APPROVED,
                reason: 'Fever',
                manager_note: null,
                submitted_at: null,
              },
            ],
            pagination: { page: 1, limit: 10, total: 2 },
          },
        });
      }
      if (url === '/leave-requests/req-1') {
        return okResponse({
          data: {
            id: 'req-1',
            employee_id: 'emp-1',
            employee_code: 'EMP-101',
            employee_name: 'Maya Patel',
            department_name: 'Engineering',
            leave_type_name: 'Casual Leave',
            leave_type: { id: 'lt-1', name: 'Casual Leave' },
            from_date: '2026-06-18',
            to_date: '2026-06-19',
            total_days: 2,
            status: LeaveRequestStatus.PENDING,
            reason: 'Family trip',
            manager_note: null,
            submitted_at: '2026-06-10T10:00:00.000Z',
            is_half_day: false,
            half_day_slot: null,
            attachment_ids: [],
            approved_by: null,
            approved_by_name: null,
            approved_at: null,
            approver_comment: null,
            rejection_reason: null,
            cancelled_at: null,
            cancelled_by_admin: false,
          },
        });
      }
      return okResponse({ data: {} });
    });
    vi.mocked(apiClient.post).mockResolvedValue(okResponse({ data: { success: true } }));

    const Wrapper = makeWrapper();
    render(
      <Wrapper>
        <LeaveRequestsPage />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByText('Maya Patel')).toBeInTheDocument();
      expect(screen.getByText('Liam Chen')).toBeInTheDocument();
    });

    expect(screen.getByText('Leave requests')).toBeInTheDocument();
    expect(screen.getByText('2 days')).toBeInTheDocument();
    expect(screen.getByText('Approved', { selector: 'span' })).toBeInTheDocument();
    // Admin list opens on pending requests
    expect(apiClient.get).toHaveBeenCalledWith('/leave-requests', {
      params: { page: 1, limit: 10, status: ['PENDING'] },
    });

    fireEvent.change(screen.getByPlaceholderText('Search employee name or ID...'), {
      target: { value: 'Maya' },
    });
    await waitFor(() => {
      expect(apiClient.get).toHaveBeenCalledWith('/leave-requests', {
        params: { page: 1, limit: 10, search: 'Maya', status: ['PENDING'] },
      });
    });

    await waitFor(() => {
      expect(screen.getByText('Maya Patel')).toBeInTheDocument();
    });

    // Clicking the row opens RequestDetailsModal
    fireEvent.click(screen.getByText('Maya Patel'));

    await waitFor(() => {
      expect(screen.getByText('Request details')).toBeInTheDocument();
      expect(screen.getByText('Balance after approval')).toBeInTheDocument();
      expect(screen.getByText('Family trip')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByPlaceholderText('Add a comment or note for the employee...'), {
      target: { value: 'Enjoy your trip!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Approve leave' }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith('/leave-requests/req-1/approve', {
        comment: 'Enjoy your trip!',
      });
    });
  });

  it('rejects a leave request from RequestDetailsModal with rejection_reason', async () => {
    vi.mocked(apiClient.get).mockResolvedValue(
      okResponse({
        data: {
          id: 'req-9',
          employee_id: 'emp-9',
          employee_code: 'EMP-109',
          employee_name: 'Rohan Verma',
          department_name: 'Ops',
          leave_type_name: 'Casual Leave',
          leave_type: { id: 'lt-1', name: 'Casual Leave' },
          from_date: '2026-07-01',
          to_date: '2026-07-03',
          total_days: 3,
          status: LeaveRequestStatus.PENDING,
          reason: 'Travel',
          manager_note: null,
          submitted_at: '2026-06-20T10:00:00.000Z',
          is_half_day: false,
          half_day_slot: null,
          attachment_ids: [],
          approved_by: null,
          approved_by_name: null,
          approved_at: null,
          approver_comment: null,
          rejection_reason: null,
          cancelled_at: null,
          cancelled_by_admin: false,
        },
      }),
    );
    vi.mocked(apiClient.post).mockResolvedValue(okResponse({ data: { success: true } }));
    const onClose = vi.fn();

    const Wrapper = makeWrapper();
    render(
      <Wrapper>
        <RequestDetailsModal isOpen={true} onClose={onClose} requestId="req-9" />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByText('Rohan Verma')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByPlaceholderText('Add a comment or note for the employee...'), {
      target: { value: 'Release freeze week' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Reject request/i }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith('/leave-requests/req-9/reject', {
        rejection_reason: 'Release freeze week',
      });
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('renders LeaveManagementPage balances, sorts, filters by department, and edits employee balance', async () => {
    const balanceItem = {
      employee_id: 'emp-1',
      employee_name: 'Maya Patel',
      employee_code: 'EMP-101',
      department_name: 'Engineering',
      designation_name: 'Senior Engineer',
      employee_avatar_url: null,
      total_allocated: 18,
      total_available: 12,
      balances: [
        {
          id: 'bal-cl',
          leave_type_id: 'lt-1',
          leave_type_code: 'CL',
          leave_type_name: 'Casual Leave',
          is_unlimited: false,
          allocated_days: 12,
          accrued_days: 12,
          carry_forward: 0,
          adjustment: 0,
          used_days: 2,
          pending_days: 0,
          consumed_days: 2,
          available_days: 10,
        },
        {
          id: 'bal-lop',
          leave_type_id: 'lt-2',
          leave_type_code: 'LOP',
          leave_type_name: 'Loss of Pay',
          is_unlimited: true,
          allocated_days: null,
          accrued_days: null,
          carry_forward: null,
          adjustment: null,
          used_days: 0,
          pending_days: 0,
          consumed_days: null,
          available_days: 0,
        },
      ],
    };

    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/menu/permissions')) {
        return okResponse({
          data: [{ module_code: 'ORG_DEPARTMENTS', action_code: 'VIEW' }],
        });
      }
      if (url.includes('/departments')) {
        return okResponse({
          success: true,
          data: { data: [{ id: 'dept-eng', name: 'Engineering' }] },
        });
      }
      return okResponse({
        data: {
          data: [balanceItem],
          pagination: { page: 1, limit: 10, total: 1 },
        },
      });
    });
    vi.mocked(apiClient.patch).mockResolvedValue(
      okResponse({ data: { ...balanceItem.balances[0], allocated_days: 15 } }),
    );

    const Wrapper = makeWrapper();
    render(
      <Wrapper>
        <LeaveManagementPage />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByText('Maya Patel')).toBeInTheDocument();
    });
    expect(screen.getByText('Leave balances')).toBeInTheDocument();
    expect(screen.getByText('12.0 / 18.0')).toBeInTheDocument();

    // Filter by department
    fireEvent.click(screen.getByRole('button', { name: /All Departments/i }));
    // The option list loads after the permission check, so wait for it
    await waitFor(() => expect(screen.getAllByText('Engineering').length).toBeGreaterThan(1));
    const deptOptions = screen.getAllByText('Engineering');
    fireEvent.click(deptOptions[0]);

    await waitFor(() => {
      expect(apiClient.get).toHaveBeenCalledWith(
        expect.stringContaining('/leave-balances'),
        expect.objectContaining({
          params: expect.objectContaining({ department_id: 'dept-eng' }),
        }),
      );
    });

    await waitFor(() => {
      expect(screen.getByText('Available Balance')).toBeInTheDocument();
    });

    // Click sortable header
    fireEvent.click(screen.getByText('Available Balance'));
    await waitFor(() => {
      expect(apiClient.get).toHaveBeenCalledWith(
        expect.stringContaining('/leave-balances'),
        expect.objectContaining({
          params: expect.objectContaining({ sort_by: 'total_available', sort_order: 'ASC' }),
        }),
      );
    });

    // Open and test EmployeeBalanceModal directly
    const WrapperModal = makeWrapper();
    render(
      <WrapperModal>
        <EmployeeBalanceModal isOpen={true} onClose={vi.fn()} employee={balanceItem} />
      </WrapperModal>,
    );

    expect(screen.getByText('Leave balance')).toBeInTheDocument();
    expect(screen.getByText('Senior Engineer')).toBeInTheDocument();
    expect(screen.getByText('CL')).toBeInTheDocument();
    expect(screen.getByText('10 days')).toBeInTheDocument();
    expect(screen.getByText('Unlimited')).toBeInTheDocument();

    const editIcon =
      document.querySelector('svg.lucide-square-pen, svg.lucide-edit-2') ||
      document.querySelectorAll('svg')[0];
    // Find the edit icon inside the CL balance card header
    const clHeading = screen.getByText('CL');
    const cardHeader = clHeading.parentElement as HTMLElement;
    const editSvg = cardHeader.querySelector('svg') as SVGElement;
    expect(editSvg || editIcon).toBeTruthy();
    fireEvent.click(editSvg);

    const numberInput = screen.getByRole('spinbutton') as HTMLInputElement;
    fireEvent.change(numberInput, { target: { value: '15' } });

    const saveSvg = cardHeader.querySelectorAll('svg')[0] as SVGElement;
    fireEvent.click(saveSvg);

    await waitFor(() => {
      expect(apiClient.patch).toHaveBeenCalledWith(
        expect.stringContaining('/leave-balances/bal-cl'),
        { allocated_days: 15, reason: 'Administrative update' },
      );
    });
  });

  const pendingList = {
    data: {
      data: [
        {
          id: 'req-1',
          employee_id: 'emp-1',
          employee_code: 'EMP-101',
          employee_name: 'Maya Patel',
          department_name: 'Engineering',
          leave_type_name: 'Casual Leave',
          from_date: '2026-06-18',
          to_date: '2026-06-19',
          total_days: 2.5,
          status: LeaveRequestStatus.PENDING,
          reason: 'Family trip',
          manager_note: null,
          submitted_at: '2026-06-10T10:00:00.000Z',
        },
      ],
      pagination: { page: 1, limit: 10, total: 1 },
    },
  };

  it('approves inline straight away and confirms with a toast', async () => {
    vi.mocked(apiClient.get).mockResolvedValue(okResponse(pendingList));
    vi.mocked(apiClient.post).mockResolvedValue(okResponse({ data: { success: true } }));

    const Wrapper = makeWrapper();
    render(
      <Wrapper>
        <LeaveRequestsListView />
      </Wrapper>,
    );

    await waitFor(() => expect(screen.getByText('Maya Patel')).toBeInTheDocument());
    expect(screen.getByText('2.5 days')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Approve leave for Maya Patel' }));

    await waitFor(() => expect(apiClient.post).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith(
        'Leave approved for Maya Patel',
        'success',
        expect.objectContaining({ label: 'Undo' }),
      ),
    );

    // Undo calls the server's revert endpoint (the approval itself was not delayed)
    const undo = vi
      .mocked(showToast)
      .mock.calls.find((c) => c[0] === 'Leave approved for Maya Patel')?.[2];
    undo?.onClick();
    await waitFor(() =>
      expect(apiClient.post).toHaveBeenCalledWith('/leave-requests/req-1/revert'),
    );
    await waitFor(() => expect(showToast).toHaveBeenCalledWith('Moved back to pending', 'success'));
  });

  it('bulk approves selected requests and shows one summary toast', async () => {
    vi.mocked(apiClient.get).mockResolvedValue(okResponse(pendingList));
    vi.mocked(apiClient.post).mockResolvedValue(okResponse({ data: { success: true } }));

    const Wrapper = makeWrapper();
    render(
      <Wrapper>
        <LeaveRequestsListView />
      </Wrapper>,
    );

    await waitFor(() => expect(screen.getByText('Maya Patel')).toBeInTheDocument());

    // [0] is the select-all checkbox in the header
    fireEvent.click(screen.getAllByRole('checkbox')[1]);
    fireEvent.click(await screen.findByRole('button', { name: 'Approve selected' }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith('/leave-requests/req-1/approve', {
        comment: undefined,
      });
      expect(showToast).toHaveBeenCalledWith(
        '1 request approved',
        'success',
        expect.objectContaining({ label: 'Undo' }),
      );
    });
    // Ticking the checkbox must not open the request
    expect(screen.queryByText('Request details')).not.toBeInTheDocument();
  });
});
