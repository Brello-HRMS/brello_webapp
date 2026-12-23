import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

import { apiClient } from '../../../lib/axios';
import { showToast } from '../../ToastFeature/ShowToast';
import ApprovalsPage from '../../../pages/approvals/ApprovalsPage';
import {
  approveCorrectionRequest,
  getAdminCorrectionRequests,
  rejectCorrectionRequest,
} from '../api/correctionsApi';
import { pickDefaultTab } from '../hooks/useApprovalQueues';
import { runForEach, validateReason } from '../hooks/useApprovalActions';
import { summarizeBulkApprove } from '../utils/summarizeBulkApprove';
import { APPROVAL_TABS } from '../types';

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

const noun = { one: 'leave request', many: 'leave requests' };

const leaveItem = (id: string, name: string) => ({
  id,
  employee_id: `emp-${id}`,
  employee_code: 'E-1',
  employee_name: name,
  department_name: 'Engineering',
  leave_type_name: 'Casual leave',
  from_date: '2026-12-24',
  to_date: '2026-12-26',
  total_days: 3,
  status: 'PENDING',
  reason: 'Family trip',
  manager_note: null,
  submitted_at: '2026-12-20T10:00:00Z',
});

const correctionItem = {
  id: 'cor-1',
  attendance_record_id: 'rec-1',
  attendance_session_id: 'ses-1',
  employee_id: 'emp-9',
  employee_name: 'Ravi Kumar',
  employee_code: 'E-9',
  attendance_date: '2026-12-21',
  requested_check_out_at: '2026-12-21T13:30:00Z',
  auto_checkout_at: '2026-12-21T18:30:00Z',
  auto_worked_minutes: 600,
  employee_reason: 'Forgot to check out at 7pm',
  approval_status: 'PENDING',
  created_at: '2026-12-22T09:00:00Z',
};

type Permission = { module_code: string; action_code: string };

function mockServer(permissions: Permission[], leave = [leaveItem('lr-1', 'Asha Rao')]) {
  vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
    if (url.includes('/menu/permissions')) return { data: permissions } as never;
    if (url === '/leave-requests/pending-approval') {
      return {
        data: { data: leave, pagination: { page: 1, limit: 100, total: leave.length } },
      } as never;
    }
    if (url === '/attendance/admin/correction-requests') {
      return { data: { data: [correctionItem], total: 1 } } as never;
    }
    throw new Error(`unexpected GET ${url}`);
  });
}

function renderPage(path = '/approvals') {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[path]}>
        <ApprovalsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('approvals helpers', () => {
  beforeEach(() => vi.clearAllMocks());

  it('calls the admin correction-request endpoints', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: { data: [], total: 0 } } as never);
    vi.mocked(apiClient.post).mockResolvedValue({ data: {} } as never);

    await getAdminCorrectionRequests({ approval_status: 'PENDING', limit: 100 });
    expect(apiClient.get).toHaveBeenCalledWith('/attendance/admin/correction-requests', {
      params: { approval_status: 'PENDING', limit: 100 },
    });

    await approveCorrectionRequest('cor-1');
    expect(apiClient.post).toHaveBeenCalledWith(
      '/attendance/admin/correction-requests/cor-1/approve',
    );

    await rejectCorrectionRequest('cor-1', 'Badge logs say 6pm');
    expect(apiClient.post).toHaveBeenCalledWith(
      '/attendance/admin/correction-requests/cor-1/reject',
      { reviewer_notes: 'Badge logs say 6pm' },
    );
  });

  it('runs every approval and reports successes and failures separately', async () => {
    const action = vi.fn(async (id: string) => {
      if (id === 'b') throw { message: 'Already approved' };
      return id;
    });
    const result = await runForEach(['a', 'b', 'c'], action);
    expect(action).toHaveBeenCalledTimes(3);
    expect(result).toEqual({
      succeeded: ['a', 'c'],
      failed: [{ id: 'b', message: 'Already approved' }],
    });
  });

  it('summarises bulk approvals for the toast', () => {
    expect(summarizeBulkApprove({ succeeded: ['a'], failed: [] }, noun)).toEqual({
      message: 'Leave request approved',
      severity: 'success',
    });
    expect(summarizeBulkApprove({ succeeded: ['a', 'b'], failed: [] }, noun).message).toBe(
      '2 leave requests approved',
    );
    expect(
      summarizeBulkApprove({ succeeded: ['a'], failed: [{ id: 'b', message: 'Locked' }] }, noun),
    ).toEqual({ message: '1 approved, 1 failed: Locked', severity: 'warning' });
  });

  it('validates rejection reasons against each module rule', () => {
    const leaveRule = { required: true, minLength: 5, maxLength: 500 };
    expect(validateReason('  ', leaveRule)).toBe('Please add a reason');
    expect(validateReason('no', leaveRule)).toBe('Reason must be at least 5 characters');
    expect(validateReason('Team offsite', leaveRule)).toBeNull();
    expect(validateReason('', { required: false, minLength: 0, maxLength: 500 })).toBeNull();
  });

  it('defaults to the first accessible tab that has pending items', () => {
    const access = {
      leave: true,
      corrections: true,
      reimbursements: false,
      timesheets: true,
      offers: false,
    };
    expect(pickDefaultTab(APPROVAL_TABS, access, { leave: 0, corrections: 2 })).toBe('corrections');
    expect(pickDefaultTab(APPROVAL_TABS, access, {})).toBe('leave');
    expect(pickDefaultTab(APPROVAL_TABS, { ...access, leave: false, corrections: false }, {})).toBe(
      'timesheets',
    );
    expect(
      pickDefaultTab(
        APPROVAL_TABS,
        {
          leave: false,
          corrections: false,
          reimbursements: false,
          timesheets: false,
          offers: false,
        },
        {},
      ),
    ).toBeNull();
  });
});

describe('ApprovalsPage', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows only permitted tabs with counts and approves a row inline', async () => {
    mockServer([
      { module_code: 'LEAVE_REQUESTS', action_code: 'approve' },
      { module_code: 'ATTENDANCE', action_code: 'approve' },
    ]);
    vi.mocked(apiClient.post).mockResolvedValue({ data: {} } as never);

    renderPage('/approvals?tab=leave');

    expect(await screen.findByText('Asha Rao')).toBeInTheDocument();
    const tablist = screen.getByRole('tablist');
    expect(
      within(tablist)
        .getAllByRole('tab')
        .map((t) => t.textContent),
    ).toEqual(['Leave1', 'Attendance corrections1']);
    expect(within(tablist).queryByText('Reimbursements')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Approve Asha Rao/ }));

    await waitFor(() =>
      expect(apiClient.post).toHaveBeenCalledWith('/leave-requests/lr-1/approve', {
        comment: undefined,
      }),
    );
    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith(
        'Leave request approved',
        'success',
        expect.objectContaining({ label: 'Undo' }),
      ),
    );

    // Undo reverts on the server right away
    vi.mocked(showToast)
      .mock.calls.find((c) => c[0] === 'Leave request approved')?.[2]
      ?.onClick();
    await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith('/leave-requests/lr-1/revert'));
  });

  it('approves selected rows in bulk and summarises failures', async () => {
    mockServer(
      [{ module_code: 'LEAVE_REQUESTS', action_code: 'approve' }],
      [leaveItem('lr-1', 'Asha Rao'), leaveItem('lr-2', 'Meera Iyer')],
    );
    vi.mocked(apiClient.post).mockImplementation(async (url: string) => {
      if (url.includes('lr-2')) throw { message: 'Insufficient balance' };
      return { data: {} } as never;
    });

    renderPage();
    await screen.findByText('Meera Iyer');

    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]); // header "select all"
    fireEvent.click(await screen.findByRole('button', { name: /Approve selected/ }));

    await waitFor(() => expect(apiClient.post).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith(
        '1 approved, 1 failed: Insufficient balance',
        'warning',
        expect.objectContaining({ label: 'Undo' }),
      ),
    );
  });

  it('asks for a reason before rejecting when the API requires one', async () => {
    mockServer([{ module_code: 'LEAVE_REQUESTS', action_code: 'approve' }]);
    vi.mocked(apiClient.post).mockResolvedValue({ data: {} } as never);

    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /Reject Asha Rao/ }));

    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reject' }));
    expect(await within(dialog).findByText('Please add a reason')).toBeInTheDocument();
    expect(apiClient.post).not.toHaveBeenCalled();

    fireEvent.change(within(dialog).getByRole('textbox'), {
      target: { value: 'Release week' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reject' }));

    await waitFor(() =>
      expect(apiClient.post).toHaveBeenCalledWith('/leave-requests/lr-1/reject', {
        rejection_reason: 'Release week',
      }),
    );
  });

  it('lists attendance corrections with the requested check-out', async () => {
    mockServer([{ module_code: 'ATTENDANCE', action_code: 'approve' }]);

    renderPage('/approvals?tab=corrections');

    expect(await screen.findByText('Ravi Kumar')).toBeInTheDocument();
    expect(screen.getByText('Forgot to check out at 7pm')).toBeInTheDocument();
    // Request type and the requested vs. recorded time
    expect(screen.getByText('Auto check-out')).toBeInTheDocument();
    expect(screen.getByText(/\(auto /)).toBeInTheDocument();
  });

  it('shows an error state with retry when a queue fails to load', async () => {
    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/menu/permissions')) {
        return { data: [{ module_code: 'LEAVE_REQUESTS', action_code: 'approve' }] } as never;
      }
      throw { message: 'Network down' };
    });

    renderPage();
    expect(await screen.findByText("Couldn't load leave requests")).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Try again/ })).toBeInTheDocument();
  });

  it('shows "All caught up" when nothing is pending', async () => {
    mockServer([{ module_code: 'LEAVE_REQUESTS', action_code: 'approve' }], []);
    renderPage();
    expect(await screen.findByText('All caught up')).toBeInTheDocument();
  });
});
