import { test, expect, type Page } from '@playwright/test';

interface MockReimbursement {
  id: string;
  employee_id: string;
  employee: { id: string; name: string; employee_code: string | null };
  title: string;
  expense_description: string | null;
  expense_date: string;
  amount: number;
  currency: string;
  reimb_status: 'Pending' | 'Approved' | 'Rejected';
  rejection_reason: string | null;
  approved_by: string | null;
  approved_at: string | null;
  is_paid: boolean;
  paid_at: string | null;
  version: number;
  created_at: string;
  updated_at: string;
  attachments: Array<{
    id: string;
    reimbursement_id: string;
    document_id: string;
    original_name?: string;
    url?: string;
    created_at: string;
  }>;
}

async function setupReimbursementMockApp(page: Page, appRole: 'ADMIN' | 'EMPLOYEE' = 'ADMIN') {
  const appId =
    appRole === 'ADMIN'
      ? '0344f625-a3af-42d2-85ba-d038c37077d8'
      : '19a61a8b-f0f5-4df0-b7ad-f608f071c71d';

  const authCookieValue = encodeURIComponent(
    JSON.stringify({
      data: {
        access_token: 'e2e-access-token',
        defaultAppId: appId,
        availableApps: [{ id: appId, name: appRole, priority: 1 }],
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

  let myReimbursements: MockReimbursement[] = [];
  let adminReimbursements: MockReimbursement[] = [
    {
      id: 'reimb-1',
      employee_id: 'emp-1',
      employee: { id: 'emp-1', name: 'Asha Rao', employee_code: 'EMP-001' },
      title: 'Client Lunch',
      expense_description: 'Team lunch with client',
      expense_date: '2026-06-01',
      amount: 2500,
      currency: 'INR',
      reimb_status: 'Pending',
      rejection_reason: null,
      approved_by: null,
      approved_at: null,
      is_paid: false,
      paid_at: null,
      version: 1,
      created_at: '2026-06-02T10:00:00Z',
      updated_at: '2026-06-02T10:00:00Z',
      attachments: [
        {
          id: 'att-1',
          reimbursement_id: 'reimb-1',
          document_id: 'doc-1',
          original_name: 'receipt.pdf',
          created_at: '2026-06-02T10:00:00Z',
        },
      ],
    },
    {
      id: 'reimb-2',
      employee_id: 'emp-2',
      employee: { id: 'emp-2', name: 'Vikram Patel', employee_code: 'EMP-002' },
      title: 'Cab Fare',
      expense_description: 'Airport transfer',
      expense_date: '2026-06-03',
      amount: 800,
      currency: 'INR',
      reimb_status: 'Pending',
      rejection_reason: null,
      approved_by: null,
      approved_at: null,
      is_paid: false,
      paid_at: null,
      version: 1,
      created_at: '2026-06-03T12:00:00Z',
      updated_at: '2026-06-03T12:00:00Z',
      attachments: [
        {
          id: 'att-2',
          reimbursement_id: 'reimb-2',
          document_id: 'doc-2',
          original_name: 'cab.pdf',
          created_at: '2026-06-03T12:00:00Z',
        },
      ],
    },
  ];

  await page.route('**/api/v1/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname.replace(/^\/api\/v1/, '');
    const method = req.method();

    if (path === '/notifications/stream') {
      return route.fulfill({
        status: 200,
        contentType: 'text/event-stream',
        body: '',
      });
    }

    const json = (data: unknown, status = 200) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify(
          status >= 400 ? data : { success: true, data, timestamp: new Date().toISOString() },
        ),
      });

    if (path === '/auth/apps') {
      return json([{ id: appId, name: appRole, priority: 1 }]);
    }
    if (path === '/menu/permissions') {
      return json([
        { module_code: 'REIMBURSEMENT', action_code: 'view' },
        { module_code: 'REIMBURSEMENT', action_code: 'create' },
        { module_code: 'REIMBURSEMENT', action_code: 'edit' },
        { module_code: 'REIMBURSEMENT', action_code: 'delete' },
      ]);
    }
    if (path === '/menu') {
      return json([]);
    }
    if (path === '/organization/setup-status' || path === '/org-setup/status') {
      return json({ completionPercentage: 100 });
    }
    if (path.startsWith('/notifications')) {
      return json({ items: [], unreadCount: 0, total: 0 });
    }

    // Document upload mocks
    if (path === '/documents/upload-url' && method === 'POST') {
      return json({ documentId: 'doc-e2e-1', uploadUrl: 'http://localhost:4173/mock-upload' });
    }
    const uploadMatch = path.match(/^\/documents\/([^/]+)\/upload$/);
    if (uploadMatch && method === 'POST') {
      return json({ success: true });
    }

    // Employee reimbursements
    if (path === '/reimbursements/me' && method === 'GET') {
      return json({
        items: myReimbursements,
        pagination: { page: 1, limit: 10, total: myReimbursements.length },
      });
    }

    if (path === '/reimbursements' && method === 'POST') {
      const body = req.postDataJSON() as {
        title: string;
        expense_description?: string;
        expense_date: string;
        amount: number;
        document_ids: string[];
      };
      const now = new Date().toISOString();
      const created: MockReimbursement = {
        id: `reimb-me-${myReimbursements.length + 1}`,
        employee_id: 'emp-1',
        employee: { id: 'emp-1', name: 'Asha Rao', employee_code: 'EMP-001' },
        title: body.title,
        expense_description: body.expense_description ?? null,
        expense_date: body.expense_date,
        amount: body.amount,
        currency: 'INR',
        reimb_status: 'Pending',
        rejection_reason: null,
        approved_by: null,
        approved_at: null,
        is_paid: false,
        paid_at: null,
        version: 1,
        created_at: now,
        updated_at: now,
        attachments: body.document_ids.map((docId, idx) => ({
          id: `att-new-${idx + 1}`,
          reimbursement_id: `reimb-me-${myReimbursements.length + 1}`,
          document_id: docId,
          original_name: 'receipt.pdf',
          created_at: now,
        })),
      };
      myReimbursements = [created, ...myReimbursements];
      return json(created, 201);
    }

    // Admin reimbursements
    if (path === '/admin/reimbursements' && method === 'GET') {
      return json({
        items: adminReimbursements,
        pagination: { page: 1, limit: 10, total: adminReimbursements.length },
      });
    }

    const statusMatch = path.match(/^\/admin\/reimbursements\/([^/]+)\/status$/);
    if (statusMatch && method === 'PATCH') {
      const id = statusMatch[1];
      const body = req.postDataJSON() as {
        status: 'Approved' | 'Rejected';
        rejection_reason?: string;
      };
      adminReimbursements = adminReimbursements.map((r) =>
        r.id === id
          ? {
              ...r,
              reimb_status: body.status,
              rejection_reason: body.rejection_reason ?? null,
              approved_at: body.status === 'Approved' ? new Date().toISOString() : null,
            }
          : r,
      );
      return json(adminReimbursements.find((r) => r.id === id));
    }

    const paidMatch = path.match(/^\/admin\/reimbursements\/([^/]+)\/mark-paid$/);
    if (paidMatch && method === 'PATCH') {
      const id = paidMatch[1];
      adminReimbursements = adminReimbursements.map((r) =>
        r.id === id ? { ...r, is_paid: true, paid_at: new Date().toISOString() } : r,
      );
      return json(adminReimbursements.find((r) => r.id === id));
    }

    return json({});
  });
}

test.describe('Reimbursement E2E Flows', () => {
  test('employee submits a new reimbursement claim with attachment on /reimbursement/me', async ({
    page,
  }) => {
    await setupReimbursementMockApp(page, 'EMPLOYEE');

    await page.goto('/reimbursement/me');

    await expect(page.getByRole('heading', { name: 'Reimbursements', exact: true })).toBeVisible();
    await expect(page.getByText('No Reimbursements Added Yet')).toBeVisible();

    await page.getByRole('button', { name: /Add reimbursement/i }).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('Add Reimbursement')).toBeVisible();

    await dialog.getByPlaceholder('e.g. Client Dinner').fill('Client Lunch');
    await dialog.getByRole('button', { name: 'Select date' }).click();
    await dialog.getByText('1', { exact: true }).first().click();

    await dialog.getByPlaceholder('e.g. 2500').fill('2500');
    await dialog.getByPlaceholder('Provide your description').fill('Team lunch with client');

    await dialog.locator('input[type="file"]').setInputFiles({
      name: 'receipt.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4 receipt'),
    });
    await expect(dialog.getByText('receipt.pdf')).toBeVisible();

    await dialog.getByRole('button', { name: 'Submit Reimbursement' }).click();

    await expect(page.getByText('Reimbursement submitted successfully')).toBeVisible();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('cell', { name: 'Client Lunch' })).toBeVisible();
    await expect(page.getByText('1 file')).toBeVisible();
    await expect(page.getByText('⊙ Pending')).toBeVisible();
  });

  test('admin approves and marks paid, and rejects with reason on /reimbursement/list', async ({
    page,
  }) => {
    await setupReimbursementMockApp(page, 'ADMIN');

    await page.goto('/reimbursement/list');

    await expect(page.getByRole('heading', { name: 'All Reimbursements' })).toBeVisible();
    await expect(page.getByText('Asha Rao')).toBeVisible();
    await expect(page.getByText('Vikram Patel')).toBeVisible();

    // Approve & Mark Paid for Client Lunch
    const lunchRow = page.locator('tr', { hasText: 'Client Lunch' });
    await lunchRow.getByRole('button', { name: 'Edit reimbursement' }).click();

    const approveDrawer = page.getByRole('dialog');
    await expect(approveDrawer.getByText('Edit Reimbursement Request')).toBeVisible();
    await approveDrawer.getByRole('button', { name: 'Pending' }).click();
    await approveDrawer.getByText('Approved', { exact: true }).click();
    await approveDrawer.getByRole('button', { name: 'Toggle paid' }).click();
    await approveDrawer.getByRole('button', { name: 'Save' }).click();

    await expect(approveDrawer).toBeHidden();
    await expect(lunchRow.getByText('✓ Approved')).toBeVisible();
    await expect(lunchRow.getByText('Yes', { exact: true })).toBeVisible();

    // Reject with reason for Cab Fare
    const cabRow = page.locator('tr', { hasText: 'Cab Fare' });
    await cabRow.getByRole('button', { name: 'Edit reimbursement' }).click();

    const rejectDrawer = page.getByRole('dialog');
    await expect(rejectDrawer.getByText('Edit Reimbursement Request')).toBeVisible();
    await rejectDrawer.getByRole('button', { name: 'Pending' }).click();
    await rejectDrawer.getByText('Rejected', { exact: true }).click();
    await rejectDrawer
      .getByPlaceholder('Provide details on why this request was rejected...')
      .fill('Missing itemized bill');
    await rejectDrawer.getByRole('button', { name: 'Save' }).click();

    await expect(rejectDrawer).toBeHidden();
    await expect(cabRow.getByText('✕ Rejected')).toBeVisible();
    await expect(cabRow.getByText('No', { exact: true })).toBeVisible();
  });
});
