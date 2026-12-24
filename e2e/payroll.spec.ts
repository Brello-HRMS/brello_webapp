import { test, expect, type Page } from '@playwright/test';

async function setupPayrollMockApp(page: Page, appRole: 'ADMIN' | 'EMPLOYEE' = 'ADMIN') {
  const authCookieValue = encodeURIComponent(
    JSON.stringify({
      data: {
        access_token: 'e2e-access-token',
        defaultAppId: appRole === 'ADMIN' ? 'app-admin' : 'app-emp',
        availableApps: [
          {
            id: appRole === 'ADMIN' ? 'app-admin' : 'app-emp',
            name: appRole,
            priority: 1,
          },
        ],
        user: {
          id: appRole === 'ADMIN' ? 'user-admin' : 'user-emp',
          email: appRole === 'ADMIN' ? 'admin@acme.com' : 'asha@acme.com',
          first_name: appRole === 'ADMIN' ? 'Acme' : 'Asha',
          last_name: appRole === 'ADMIN' ? 'Admin' : 'Rao',
          enterprise_id: 'ent-1',
          organization_id: 'org-1',
        },
      },
    }),
  );

  await page.context().addCookies([
    {
      name: 'auth_response',
      value: authCookieValue,
      domain: 'localhost',
      path: '/',
    },
  ]);

  let runState: Record<string, unknown> | null = null;
  let itemState: {
    id: string;
    payroll_run_id: string;
    user_id: string;
    user: { id: string; first_name: string; last_name: string };
    total_working_days: number;
    present_days: number;
    paid_leave_days: number;
    lop_days: number;
    gross: number;
    deductions_total: number;
    reimbursement_total: number;
    bonus_total: number;
    net: number;
    employer_contribution: number;
    item_status: string;
    payout_status: string;
  } = {
    id: 'item-1',
    payroll_run_id: 'run-jun',
    user_id: 'user-emp',
    user: { id: 'user-emp', first_name: 'Asha', last_name: 'Rao' },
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
    item_status: 'pending',
    payout_status: 'pending',
  };
  let adjustments: Array<{
    id: string;
    payroll_run_id: string;
    user_id: string;
    adjustment_type: string;
    amount: number;
    reason?: string;
  }> = [];

  await page.route('**/api/v1/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname.replace(/^\/api\/v1/, '');
    const method = req.method();

    const json = (data: unknown, status = 200) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify(
          status >= 400 ? data : { success: true, data, timestamp: new Date().toISOString() },
        ),
      });

    if (path === '/auth/apps') {
      return json([
        { id: appRole === 'ADMIN' ? 'app-admin' : 'app-emp', name: appRole, priority: 1 },
      ]);
    }
    if (path === '/menu/permissions') {
      return json(
        appRole === 'ADMIN'
          ? [
              { module_code: 'PAYROLL_OVERVIEW', action_code: 'view' },
              { module_code: 'PAYROLL_OVERVIEW', action_code: 'create' },
              { module_code: 'PAYROLL_OVERVIEW', action_code: 'update' },
              { module_code: 'PAYROLL_OVERVIEW', action_code: 'approve' },
              { module_code: 'BILLING_PLAN', action_code: 'view' },
            ]
          : [],
      );
    }
    if (path === '/menu') {
      return json([
        {
          label: 'Payroll',
          icon: 'DollarSign',
          path: '/payroll/listing',
          children: [{ label: 'Runs', path: '/payroll/runs' }],
        },
      ]);
    }
    if (path === '/org-setup/status') return json({ completionPercentage: 100 });
    if (path.startsWith('/notifications')) return json({ items: [], unreadCount: 0, total: 0 });
    if (path === '/billing/overview') {
      return json({
        subscription: { sub_status: 'Active', billing_cycle: 'Monthly', plan: { name: 'Premium' } },
      });
    }

    if (path === '/payroll/runs' && method === 'GET') {
      return json(runState ? [runState] : []);
    }
    if (path === '/payroll/runs' && method === 'POST') {
      const body = req.postDataJSON();
      runState = {
        id: 'run-jun',
        month: body.month,
        year: body.year,
        pay_period_from: '2026-06-01',
        pay_period_to: '2026-06-30',
        run_status: 'draft',
        total_employees: 0,
        total_working_days: 30,
        total_gross: 0,
        total_deductions: 0,
        total_net: 0,
        total_reimbursement: 0,
        total_employer_contribution: 0,
        is_disbursed: false,
      };
      return json(runState, 201);
    }
    if (path === '/payroll/runs/run-jun' && method === 'GET') {
      return json(runState);
    }
    if (path === '/payroll/runs/run-jun/prepare' && method === 'POST') {
      runState = { ...runState, total_employees: 1 };
      return json({ run_id: 'run-jun', total_employees: 1, pending: 1, errors: 0, warnings: [] });
    }
    if (path === '/payroll/runs/run-jun/validation' && method === 'GET') {
      const processedCount = itemState.item_status === 'processed' ? 1 : 0;
      const pendingCount = itemState.item_status === 'pending' ? 1 : 0;
      return json({
        run_id: 'run-jun',
        can_process: true,
        counts: { pending: pendingCount, processed: processedCount, error: 0 },
        blocking: [],
        attendance: {
          finalized: true,
          pending_approval_count: 0,
          pending_approval_employee_ids: [],
        },
        corrections: { pending_count: 0, pending_employee_ids: [] },
      });
    }
    if (path === '/payroll/runs/run-jun/items' && method === 'GET') {
      return json({
        data: runState?.total_employees ? [itemState] : [],
        pagination: { page: 1, limit: 200, total: runState?.total_employees ? 1 : 0 },
      });
    }
    // The run page calculates in one call: prepare roster + process.
    if (path === '/payroll/runs/run-jun/calculate' && method === 'POST') {
      itemState = { ...itemState, item_status: 'processed' };
      runState = {
        ...runState,
        run_status: 'completed',
        total_employees: 1,
        total_gross: 50000,
        total_deductions: 1800,
        total_net: 48200,
      };
      return json({
        run_id: 'run-jun',
        processed: 1,
        errors: 0,
        queued: false,
        totals: {
          total_employees: 1,
          total_gross: 50000,
          total_deductions: 1800,
          total_net: 48200,
          total_reimbursement: 0,
          total_employer_contribution: 1800,
        },
        prepared: { run_id: 'run-jun', total_employees: 1, pending: 1, errors: 0, warnings: [] },
      });
    }
    if (path === '/payroll/runs/run-jun/process' && method === 'POST') {
      itemState = { ...itemState, item_status: 'processed' };
      runState = {
        ...runState,
        run_status: 'completed',
        total_employees: 1,
        total_gross: 50000,
        total_deductions: 1800,
        total_net: 48200,
      };
      return json({
        run_id: 'run-jun',
        processed: 1,
        errors: 0,
        totals: {
          total_employees: 1,
          total_gross: 50000,
          total_deductions: 1800,
          total_net: 48200,
          total_reimbursement: 0,
          total_employer_contribution: 1800,
        },
      });
    }
    if (path === '/payroll/runs/run-jun/items/item-1/adjustments' && method === 'GET') {
      return json(adjustments);
    }
    if (path === '/payroll/runs/run-jun/items/item-1/adjustments' && method === 'POST') {
      const body = req.postDataJSON();
      const created = { id: 'adj-1', payroll_run_id: 'run-jun', user_id: 'user-emp', ...body };
      adjustments = [...adjustments, created];
      return json(created, 201);
    }
    if (path === '/payroll/runs/run-jun/items/item-1/reprocess' && method === 'POST') {
      const bonus = adjustments.reduce((s, a) => s + Number(a.amount), 0);
      itemState = { ...itemState, gross: 50000 + bonus, bonus_total: bonus, net: 48200 + bonus };
      runState = { ...runState, total_gross: itemState.gross, total_net: itemState.net };
      return json(itemState);
    }
    if (path === '/payroll/runs/run-jun/lock' && method === 'POST') {
      runState = { ...runState, run_status: 'locked' };
      return json(runState);
    }
    if (path === '/payroll/runs/run-jun/disburse' && method === 'POST') {
      itemState = { ...itemState, payout_status: 'paid' };
      runState = { ...runState, is_disbursed: true };
      return json({ run_id: 'run-jun', marked_paid: 1, total_processed: 1, is_disbursed: true });
    }
    if (path === '/payroll/runs/run-jun/payslips/item-1' && method === 'GET') {
      return json({
        period: { month: 'jun', year: 2026 },
        run_status: runState?.run_status ?? 'locked',
        employee: { user_id: 'user-emp', name: 'Asha Rao' },
        attendance: { total_working_days: 30, present_days: 30, paid_leave_days: 0, lop_days: 0 },
        earnings: [
          { name: 'Basic Salary', type: 'earning', value: 50000, calculated_value: 50000 },
        ],
        deductions: [{ name: 'PF', type: 'statutory', value: 1800, calculated_value: 1800 }],
        adjustments: [],
        summary: {
          gross: itemState.gross,
          deductions_total: 1800,
          reimbursement_total: 0,
          bonus_total: itemState.bonus_total,
          net: itemState.net,
          employer_contribution: 1800,
        },
        item_status: 'processed',
      });
    }
    if (path === '/payroll/me/payslips' && method === 'GET') {
      return json([
        {
          run_id: 'run-jun',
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
    if (path === '/payroll/me/payslips/item-1' && method === 'GET') {
      return json({
        period: { month: 'jun', year: 2026 },
        run_status: 'locked',
        employee: { user_id: 'user-emp', name: 'Asha Rao' },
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

    return json({});
  });
}

test.describe('Payroll E2E Flows', () => {
  test('admin creates, prepares, processes, locks, and disburses a monthly payroll run', async ({
    page,
  }) => {
    await setupPayrollMockApp(page, 'ADMIN');
    await page.goto('/payroll/runs');

    await page.getByRole('button', { name: 'Run payroll for another month' }).click();
    await page.locator('#run-month').selectOption('jun');
    await page.locator('#run-year').selectOption('2026');
    await page.getByRole('button', { name: 'Start payroll run' }).click();

    await expect(page).toHaveURL(/\/payroll\/runs\/run-jun$/);
    await expect(page.getByText(/Payroll — June 2026/i)).toBeVisible();

    // Step 1: calculate (prepares the roster and processes it)
    await page.getByRole('button', { name: 'Calculate payroll' }).click();
    await expect(page.getByText('Asha Rao')).toBeVisible();

    // Step 2: approve & publish (locks the run)
    await page.getByRole('button', { name: 'Approve & publish payslips' }).click();
    await page.getByRole('button', { name: 'Approve & publish', exact: true }).click();

    // Step 3: mark as paid with a bank reference
    await page.getByRole('button', { name: 'Mark as paid' }).click();
    const paidForm = page.locator('form', { has: page.locator('#disb-ref') });
    await paidForm.locator('#disb-ref').fill('UTR-JUN-2026');
    await paidForm.getByRole('button', { name: 'Mark as paid' }).click();
    await expect(page.getByRole('heading', { name: 'Payroll complete' })).toBeVisible();

    // Clicking a processed employee opens their payslip
    await page.getByText('Asha Rao').click();
    await expect(page.getByText(/Payslip — June 2026/i)).toBeVisible();
  });

  test('employee views their finalized payslips on /payslips/me', async ({ page }) => {
    await setupPayrollMockApp(page, 'EMPLOYEE');
    await page.goto('/payslips/me');

    await expect(page.getByRole('heading', { name: 'My payslips' })).toBeVisible();
    await page.getByRole('row', { name: 'View June 2026 payslip' }).click();
    await expect(page.getByText(/Payslip — June 2026/i)).toBeVisible();
  });
});
