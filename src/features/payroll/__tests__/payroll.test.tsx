import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { apiClient } from '../../../lib/axios';
import * as payrollApi from '../api/payrollApi';
import PayrollRunsPage from '../../../pages/payroll/PayrollRunsPage';
import PayrollRunDetailPage from '../../../pages/payroll/PayrollRunDetailPage';
import MyPayslipsPage from '../../../pages/employee-payslips/MyPayslipsPage';

vi.mock('../../../lib/axios', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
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

const okResponse = <T,>(data: T) => ({ data }) as never;

function makeWrapper(initialEntry = '/payroll/runs') {
  const qc = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[initialEntry]}>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Payroll Frontend API & Pages', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls payroll run, payslip, and propagation API endpoints cleanly', async () => {
    vi.mocked(apiClient.post).mockResolvedValue(okResponse({ id: 'run-1' }));
    vi.mocked(apiClient.get).mockResolvedValue(okResponse([]));

    await payrollApi.createPayrollRun({ month: 'jun', year: 2026 });
    expect(apiClient.post).toHaveBeenCalledWith(expect.stringContaining('/payroll/runs'), {
      month: 'jun',
      year: 2026,
    });

    await payrollApi.bulkAssignEmployeeSalary({
      user_ids: ['u-1'],
      template_id: 'tpl-1',
      ctc: 60000,
      effective_from: '2026-06-01',
    });
    expect(apiClient.post).toHaveBeenCalledWith(
      expect.stringContaining('/payroll/employee-salary-assignments/bulk'),
      expect.objectContaining({ ctc: 60000 }),
    );

    await payrollApi.applyComponentPropagation({
      component_id: 'c-1',
      effective_from: '2026-07-01',
      scope: 'selected_employees',
    });
    expect(apiClient.post).toHaveBeenCalledWith(
      expect.stringContaining('/payroll/propagation/apply'),
      expect.objectContaining({ scope: 'selected_employees' }),
    );

    await payrollApi.getMyPayslips();
    expect(apiClient.get).toHaveBeenCalledWith(expect.stringContaining('/payroll/me/payslips'));
  });

  it('renders PayrollRunsPage, filters runs, and creates a new draft run', async () => {
    const sampleRuns = [
      {
        id: 'run-jun',
        month: 'jun',
        year: 2026,
        pay_period_from: '2026-06-01',
        pay_period_to: '2026-06-30',
        run_status: 'completed',
        total_employees: 4,
        total_working_days: 30,
        total_gross: 200000,
        total_deductions: 15000,
        total_net: 185000,
        total_reimbursement: 0,
        total_employer_contribution: 7200,
        is_disbursed: false,
      },
    ];
    vi.mocked(apiClient.get).mockResolvedValue(okResponse(sampleRuns));
    vi.mocked(apiClient.post).mockResolvedValue(
      okResponse({ id: 'run-jul', month: 'jul', year: 2026, run_status: 'draft' }),
    );

    const Wrapper = makeWrapper('/payroll/runs');
    render(
      <Wrapper>
        <Routes>
          <Route path="/payroll/runs" element={<PayrollRunsPage />} />
          <Route path="/payroll/runs/:runId" element={<div>Run Detail Target</div>} />
        </Routes>
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByText(/June 2026/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /New Payroll Run/i }));
    await waitFor(() => {
      expect(screen.getByText(/Create Monthly Payroll Run/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /Create Draft Run/i }));
    await waitFor(() => {
      expect(screen.getByText(/Run Detail Target/i)).toBeTruthy();
    });
  });

  it('renders PayrollRunDetailPage actions for prepare, process, adjustments, lock, and payslip modal', async () => {
    const run = {
      id: 'run-1',
      month: 'jun',
      year: 2026,
      pay_period_from: '2026-06-01',
      pay_period_to: '2026-06-30',
      run_status: 'completed',
      total_employees: 1,
      total_working_days: 30,
      total_gross: 50000,
      total_deductions: 1800,
      total_net: 48200,
      total_reimbursement: 0,
      total_employer_contribution: 1800,
      is_disbursed: false,
    };
    const validation = {
      run_id: 'run-1',
      can_process: true,
      counts: { pending: 0, processed: 1, error: 0 },
      blocking: [],
      attendance: { finalized: true, pending_approval_count: 0, pending_approval_employee_ids: [] },
      corrections: { pending_count: 0, pending_employee_ids: [] },
    };
    const items = {
      data: [
        {
          id: 'item-1',
          payroll_run_id: 'run-1',
          user_id: 'u-1',
          user: { id: 'u-1', first_name: 'Asha', last_name: 'Rao' },
          total_working_days: 30,
          present_days: 30,
          paid_leave_days: 0,
          lop_days: 0,
          gross: 50000,
          deductions_total: 1800,
          reimbursement_total: 0,
          bonus_total: 0,
          net: 48200,
          employer_contribution: 1800,
          item_status: 'processed',
          payout_status: 'pending',
        },
      ],
      pagination: { page: 1, limit: 200, total: 1 },
    };

    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.endsWith('/runs/run-1')) return okResponse(run);
      if (url.endsWith('/validation')) return okResponse(validation);
      if (url.endsWith('/items')) return okResponse(items);
      if (url.endsWith('/payslips/item-1')) {
        return okResponse({
          period: { month: 'jun', year: 2026 },
          run_status: 'completed',
          employee: { user_id: 'u-1', name: 'Asha Rao' },
          attendance: { total_working_days: 30, present_days: 30, paid_leave_days: 0, lop_days: 0 },
          earnings: [
            { name: 'Basic Salary', type: 'earning', value: 50000, calculated_value: 50000 },
          ],
          deductions: [{ name: 'PF', type: 'statutory', value: 1800, calculated_value: 1800 }],
          adjustments: [],
          summary: {
            gross: 50000,
            deductions_total: 1800,
            reimbursement_total: 0,
            bonus_total: 0,
            net: 48200,
            employer_contribution: 1800,
          },
          item_status: 'processed',
        });
      }
      return okResponse([]);
    });

    vi.mocked(apiClient.post).mockResolvedValue(okResponse({ ...run, run_status: 'locked' }));

    const Wrapper = makeWrapper('/payroll/runs/run-1');
    render(
      <Wrapper>
        <Routes>
          <Route path="/payroll/runs/:runId" element={<PayrollRunDetailPage />} />
        </Routes>
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Asha Rao/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /Payslip/i }));
    await waitFor(() => {
      expect(screen.getByText(/Payslip — June 2026/i)).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: /Close modal/i }));

    fireEvent.click(screen.getByRole('button', { name: /Lock Run/i }));
    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(expect.stringContaining('/runs/run-1/lock'));
    });
  });

  it('renders MyPayslipsPage and opens payslip detail & PDF download', async () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.endsWith('/payroll/me/payslips')) {
        return okResponse([
          {
            run_id: 'run-1',
            item_id: 'item-1',
            month: 'jun',
            year: 2026,
            gross: 50000,
            deductions: 1800,
            net: 48200,
            payout_status: 'paid',
          },
        ]);
      }
      if (url.endsWith('/payroll/me/payslips/item-1')) {
        return okResponse({
          period: { month: 'jun', year: 2026 },
          run_status: 'locked',
          employee: { user_id: 'u-1', name: 'Asha Rao' },
          attendance: {
            total_working_days: 30,
            present_days: 29,
            paid_leave_days: 0,
            lop_days: 1,
            lop_deduction: 1666.67,
            overtime_minutes: 120,
            overtime_pay: 500,
          },
          earnings: [
            { name: 'Basic Salary', type: 'earning', value: 50000, calculated_value: 50000 },
          ],
          deductions: [],
          adjustments: [],
          summary: {
            gross: 50000,
            deductions_total: 1800,
            reimbursement_total: 0,
            bonus_total: 0,
            net: 48200,
            employer_contribution: 1800,
          },
          item_status: 'processed',
        });
      }
      if (url.endsWith('/payroll/me/payslips/item-1/pdf')) {
        return okResponse({ url: 'https://s3.local/payslip.pdf' });
      }
      return okResponse([]);
    });

    const Wrapper = makeWrapper('/payslips/me');
    render(
      <Wrapper>
        <Routes>
          <Route path="/payslips/me" element={<MyPayslipsPage />} />
        </Routes>
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByText(/My Payslips/i)).toBeTruthy();
      expect(screen.getAllByText(/June 2026/i).length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getByRole('button', { name: /View/i }));
    await waitFor(() => {
      expect(screen.getByText(/Payslip — June 2026/i)).toBeTruthy();
      expect(screen.getByText(/2\.0h/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /Download PDF/i }));
    await waitFor(() => {
      expect(openSpy).toHaveBeenCalledWith(
        'https://s3.local/payslip.pdf',
        '_blank',
        'noopener,noreferrer',
      );
    });
    openSpy.mockRestore();
  });
});
