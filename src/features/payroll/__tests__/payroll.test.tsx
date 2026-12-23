import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { apiClient } from '../../../lib/axios';
import * as payrollApi from '../api/payrollApi';
import { inferSalaryTemplateId } from '../hooks/useSalaryEditor';
import PayrollRunsPage from '../../../pages/payroll/PayrollRunsPage';
import PayrollRunDetailPage from '../../../pages/payroll/PayrollRunDetailPage';
import MyPayslipsPage from '../../../pages/employee-payslips/MyPayslipsPage';

import type { EmployeeSalaryStructure, SalaryTemplate } from '../types/payrollConfigTypes';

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
        run_status: 'locked',
        total_employees: 4,
        total_working_days: 30,
        total_gross: 200000,
        total_deductions: 15000,
        total_net: 185000,
        total_reimbursement: 0,
        total_employer_contribution: 7200,
        is_disbursed: true,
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

    // Shared status vocabulary: a locked, disbursed run is "Paid".
    const row = screen.getByRole('row', { name: /Open June 2026 payroll/i });
    expect(row.textContent).toContain('Paid');

    // "Paid" and "Published" are filtered on the server by payout status.
    fireEvent.click(screen.getByRole('button', { name: /^Paid$/ }));
    await waitFor(() => {
      expect(apiClient.get).toHaveBeenCalledWith(expect.stringContaining('/payroll/runs'), {
        params: { status: undefined, payout_status: 'paid', year: new Date().getFullYear() },
      });
    });

    // One click starts the month after the latest run.
    fireEvent.click(screen.getByRole('button', { name: /Run payroll for July 2026/i }));
    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(expect.stringContaining('/payroll/runs'), {
        month: 'jul',
        year: 2026,
      });
      expect(screen.getByText(/Run Detail Target/i)).toBeTruthy();
    });
  });

  it('lets the admin pick another month for a payroll run', async () => {
    vi.mocked(apiClient.get).mockResolvedValue(okResponse([]));
    vi.mocked(apiClient.post).mockResolvedValue(
      okResponse({ id: 'run-mar', month: 'mar', year: 2026, run_status: 'draft' }),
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

    fireEvent.click(await screen.findByRole('button', { name: /Run payroll for another month/i }));
    fireEvent.change(screen.getByLabelText('Month'), { target: { value: 'mar' } });
    fireEvent.change(screen.getByLabelText('Year'), { target: { value: '2026' } });
    fireEvent.click(screen.getByRole('button', { name: /Start payroll run/i }));
    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(expect.stringContaining('/payroll/runs'), {
        month: 'mar',
        year: 2026,
      });
      expect(screen.getByText(/Run Detail Target/i)).toBeTruthy();
    });
  });

  it('opens a payslip from the row and confirms before approving & publishing', async () => {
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

    fireEvent.click(screen.getByRole('row', { name: /View payslip for Asha Rao/i }));
    await waitFor(() => {
      expect(screen.getByText(/Payslip — June 2026/i)).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: /Close modal/i }));

    // Publishing asks for confirmation with the period, headcount and net pay.
    fireEvent.click(screen.getByRole('button', { name: /Approve & publish payslips/i }));
    expect(await screen.findByText('Approve & publish payslips?')).toBeTruthy();
    expect(apiClient.post).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /^Approve & publish$/i }));
    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(expect.stringContaining('/runs/run-1/lock'));
    });
  });

  it('calculates a draft run with the one-step calculate endpoint', async () => {
    const run = {
      id: 'run-2',
      month: 'jul',
      year: 2026,
      pay_period_from: '2026-07-01',
      pay_period_to: '2026-07-31',
      run_status: 'draft',
      total_employees: 0,
      total_working_days: 31,
      total_gross: 0,
      total_deductions: 0,
      total_net: 0,
      total_reimbursement: 0,
      total_employer_contribution: 0,
      is_disbursed: false,
    };
    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.endsWith('/runs/run-2')) return okResponse(run);
      if (url.endsWith('/validation')) {
        return okResponse({
          run_id: 'run-2',
          can_process: false,
          counts: { pending: 0, processed: 0, error: 0 },
          blocking: [],
          attendance: {
            finalized: true,
            pending_approval_count: 0,
            pending_approval_employee_ids: [],
          },
          corrections: { pending_count: 0, pending_employee_ids: [] },
        });
      }
      if (url.endsWith('/items')) {
        return okResponse({ data: [], pagination: { page: 1, limit: 200, total: 0 } });
      }
      return okResponse([]);
    });
    vi.mocked(apiClient.post).mockResolvedValue(
      okResponse({
        run_id: 'run-2',
        queued: false,
        total: 3,
        processed: 3,
        errors: 0,
        totals: {},
        prepared: { run_id: 'run-2', total_employees: 3, pending: 3, errors: 0, warnings: [] },
      }),
    );

    const Wrapper = makeWrapper('/payroll/runs/run-2');
    render(
      <Wrapper>
        <Routes>
          <Route path="/payroll/runs/:runId" element={<PayrollRunDetailPage />} />
        </Routes>
      </Wrapper>,
    );

    expect(await screen.findByText('No employees yet')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Calculate payroll$/i }));
    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledTimes(1);
    });
    // One server call prepares the draft and processes it.
    expect(String(vi.mocked(apiClient.post).mock.calls[0][0])).toContain('/runs/run-2/calculate');
  });

  it('renders MyPayslipsPage and downloads the payslip PDF as a named file', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      blob: async () => new Blob(['%PDF'], { type: 'application/pdf' }),
    } as unknown as Response);
    const createUrl = vi.fn(() => 'blob:payslip');
    const revokeUrl = vi.fn();
    Object.assign(URL, { createObjectURL: createUrl, revokeObjectURL: revokeUrl });
    const downloads: string[] = [];
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloads.push(this.download);
    });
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
      expect(screen.getByText(/My payslips/i)).toBeTruthy();
      expect(screen.getByText(/Latest payslip/i)).toBeTruthy();
      expect(screen.getAllByText(/June 2026/i).length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getByRole('row', { name: /View June 2026 payslip/i }));
    await waitFor(() => {
      expect(screen.getByText(/Payslip — June 2026/i)).toBeTruthy();
      expect(screen.getByText(/2\.0h/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /Download PDF/i }));
    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith('https://s3.local/payslip.pdf');
      expect(downloads).toContain('Payslip-June-2026.pdf');
    });
    fetchSpy.mockRestore();
    clickSpy.mockRestore();
  });
  it('pre-fills the salary editor with the template the salary was built from', () => {
    const tpl = (id: string, names: string[]) =>
      ({
        id,
        name: id,
        is_active: true,
        components: names.map((name) => ({ component: { name } })),
      }) as unknown as SalaryTemplate;
    const templates = [tpl('tpl-a', ['Basic Salary']), tpl('tpl-b', ['Basic Salary'])];
    const structure = (template_id: string | null) =>
      ({
        employee: { name: 'Asha' },
        ctc: 600000,
        template_id,
        components: [{ component_name: 'Basic Salary' }],
      }) as unknown as EmployeeSalaryStructure;

    // The server's template wins even when another template has the same components.
    expect(inferSalaryTemplateId(structure('tpl-b'), templates)).toBe('tpl-b');
    // A template that no longer exists is not guessed at.
    expect(inferSalaryTemplateId(structure('tpl-gone'), templates)).toBe('');
    // Legacy salaries without a recorded template fall back to matching components.
    expect(inferSalaryTemplateId(structure(null), [templates[0]])).toBe('tpl-a');
  });
});
