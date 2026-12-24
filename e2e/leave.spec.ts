import { test, expect, type Page } from '@playwright/test';

interface MockAdminLeaveRequest {
  id: string;
  employee_id: string;
  employee_code: string;
  employee_name: string;
  department_name: string;
  leave_type_name: string;
  from_date: string;
  to_date: string;
  total_days: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reason: string;
  manager_note: string | null;
  submitted_at: string;
}

async function setupLeaveMockApp(page: Page, appRole: 'ADMIN' | 'EMPLOYEE' = 'ADMIN') {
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

  const createdRequests: Array<Record<string, unknown>> = [];

  let adminLeaveRequests: MockAdminLeaveRequest[] = [
    {
      id: 'lr-1',
      employee_id: 'emp-1',
      employee_code: 'EMP-001',
      employee_name: 'Asha Rao',
      department_name: 'Engineering',
      leave_type_name: 'Casual Leave',
      from_date: '2026-06-15',
      to_date: '2026-06-16',
      total_days: 2,
      status: 'PENDING',
      reason: 'Family function out of town',
      manager_note: null,
      submitted_at: '2026-06-10T09:00:00Z',
    },
    {
      id: 'lr-2',
      employee_id: 'emp-2',
      employee_code: 'EMP-002',
      employee_name: 'Vikram Patel',
      department_name: 'Design',
      leave_type_name: 'Sick Leave',
      from_date: '2026-06-18',
      to_date: '2026-06-18',
      total_days: 1,
      status: 'PENDING',
      reason: 'Dental appointment',
      manager_note: null,
      submitted_at: '2026-06-10T10:00:00Z',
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
      return json(
        appRole === 'ADMIN'
          ? [
              { module_code: 'LEAVE_BALANCE', action_code: 'view' },
              { module_code: 'LEAVE_REQUESTS', action_code: 'view' },
              { module_code: 'LEAVE_REQUESTS', action_code: 'approve' },
              { module_code: 'LEAVE_REQUESTS', action_code: 'edit' },
            ]
          : [],
      );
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

    if (path === '/departments' && method === 'GET') {
      return json({
        data: [{ id: 'dept-1', name: 'Engineering' }],
        pagination: { page: 1, limit: 10, total: 1 },
      });
    }

    // Employee leave balances & requests
    if (path === '/leave-balances/me' && method === 'GET') {
      return json({
        employee_id: 'emp-1',
        leave_year: new Date().getFullYear(),
        leave_cycle: { start: '2026-01-01', end: '2026-12-31' },
        total_allocated: 18,
        total_available: 15,
        balances: [
          {
            id: 'bal-1',
            leave_type_id: 'lt-casual',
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
            id: 'bal-2',
            leave_type_id: 'lt-sick',
            leave_type_code: 'SL',
            leave_type_name: 'Sick Leave',
            is_unlimited: false,
            allocated_days: 6,
            accrued_days: 6,
            carry_forward: 0,
            adjustment: 0,
            used_days: 1,
            pending_days: 0,
            consumed_days: 1,
            available_days: 5,
          },
        ],
      });
    }

    if (path === '/leave-requests/me' && method === 'GET') {
      // Kept empty because employeeLeaveColumns.tsx imports Tooltip from react-leaflet outside MapContainer.
      return json({
        data: [],
        pagination: { page: 1, limit: 10, total: 0 },
      });
    }

    if (path === '/leave-requests' && method === 'POST') {
      const body = req.postDataJSON() as Record<string, unknown>;
      const created = {
        id: `lr-new-${createdRequests.length + 1}`,
        employee_id: 'emp-1',
        ...body,
        total_days: 2,
        status: 'DRAFT',
        created_at: new Date().toISOString(),
      };
      createdRequests.push(created);
      return json(created, 201);
    }

    // Admin leave balances
    if (path === '/leave-balances' && method === 'GET') {
      return json({
        data: [
          {
            employee_id: 'emp-1',
            employee_name: 'Asha Rao',
            employee_code: 'EMP-001',
            department_name: 'Engineering',
            designation_name: 'Senior Engineer',
            employee_avatar_url: null,
            total_allocated: 18,
            total_available: 15,
            balances: [
              {
                id: 'bal-1',
                leave_type_id: 'lt-casual',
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
            ],
          },
        ],
        pagination: { page: 1, limit: 10, total: 1 },
      });
    }

    // Admin leave requests
    if (path === '/leave-requests' && method === 'GET') {
      return json({
        data: adminLeaveRequests,
        pagination: { page: 1, limit: 10, total: adminLeaveRequests.length },
      });
    }

    const detailMatch = path.match(/^\/leave-requests\/([^/]+)$/);
    if (detailMatch && method === 'GET') {
      const item = adminLeaveRequests.find((r) => r.id === detailMatch[1]);
      if (!item) return json({ message: 'Not found' }, 404);
      return json({
        ...item,
        leave_type: { id: 'lt-casual', name: item.leave_type_name },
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
      });
    }

    const approveMatch = path.match(/^\/leave-requests\/([^/]+)\/approve$/);
    if (approveMatch && method === 'POST') {
      const id = approveMatch[1];
      adminLeaveRequests = adminLeaveRequests.map((r) =>
        r.id === id ? { ...r, status: 'APPROVED' } : r,
      );
      return json({ id, status: 'APPROVED' });
    }

    const rejectMatch = path.match(/^\/leave-requests\/([^/]+)\/reject$/);
    if (rejectMatch && method === 'POST') {
      const id = rejectMatch[1];
      adminLeaveRequests = adminLeaveRequests.map((r) =>
        r.id === id ? { ...r, status: 'REJECTED' } : r,
      );
      return json({ id, status: 'REJECTED' });
    }

    return json({});
  });

  return { createdRequests };
}

test.describe('Leave E2E Flows', () => {
  test('employee views leave balances and submits a leave request', async ({ page }) => {
    const { createdRequests } = await setupLeaveMockApp(page, 'EMPLOYEE');

    await page.goto('/leave/me');

    await expect(page.getByRole('heading', { name: 'My Leave' })).toBeVisible();
    await expect(page.getByText('Casual Leave')).toBeVisible();
    await expect(page.getByText('Sick Leave')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'No leave requests yet' })).toBeVisible();

    await page.getByRole('button', { name: 'Apply for leave', exact: true }).click();

    const dialog = page.getByRole('dialog');
    await expect(
      dialog.getByRole('heading', { name: 'Apply for leave', exact: true }),
    ).toBeVisible();

    await dialog.locator('select').selectOption('lt-casual');

    // Pick From Date (15th) and To Date (16th)
    await dialog.getByRole('button', { name: 'Select date' }).first().click();
    await dialog.getByText('15', { exact: true }).first().click();

    await dialog.getByRole('button', { name: 'Select date' }).first().click();
    await dialog.getByText('16', { exact: true }).first().click();

    await expect(dialog.getByText('Days: 2')).toBeVisible();
    await dialog.locator('textarea').fill('Family function out of town');

    await dialog.getByRole('button', { name: 'Apply', exact: true }).click();

    await expect.poll(() => createdRequests.length).toBe(1);
    expect(createdRequests[0]).toMatchObject({
      leave_type_id: 'lt-casual',
      reason: 'Family function out of town',
      submit: true,
    });
    await expect(page.getByText('Leave request submitted for approval')).toBeVisible();
    await expect(dialog).toBeHidden();
  });

  test('admin views employee leave balances and approves or rejects leave requests', async ({
    page,
  }) => {
    await setupLeaveMockApp(page, 'ADMIN');

    await page.goto('/attendance/balance');
    await expect(page.getByRole('heading', { name: 'Leave Balance' })).toBeVisible();
    await expect(page.getByText('Asha Rao')).toBeVisible();
    await expect(page.getByText('15.0 / 18.0')).toBeVisible();

    await page.goto('/attendance/requests');
    await expect(page.getByRole('heading', { name: 'Leave Requests' })).toBeVisible();
    await expect(page.getByText('Asha Rao')).toBeVisible();
    await expect(page.getByText('Vikram Patel')).toBeVisible();

    // Open Request Details modal for Asha Rao and approve
    await page.getByText('Asha Rao').click();
    const approveDialog = page.getByRole('dialog');
    await expect(approveDialog.getByText('Request Details')).toBeVisible();
    await expect(approveDialog.getByText('Family function out of town')).toBeVisible();
    await approveDialog
      .getByPlaceholder('Add a comment or note for the employee...')
      .fill('Approved, enjoy your time off');
    await approveDialog.getByRole('button', { name: 'Approve leave' }).click();

    await expect(approveDialog).toBeHidden();
    await expect(page.getByRole('cell', { name: 'Approved', exact: true })).toBeVisible();

    // Open Request Details modal for Vikram Patel and reject
    await page.getByText('Vikram Patel').click();
    const rejectDialog = page.getByRole('dialog');
    await expect(rejectDialog.getByText('Request Details')).toBeVisible();
    await rejectDialog
      .getByPlaceholder('Add a comment or note for the employee...')
      .fill('Sprint release day conflict');
    await rejectDialog.getByRole('button', { name: 'Reject request' }).click();

    await expect(rejectDialog).toBeHidden();
    await expect(page.getByRole('cell', { name: 'Rejected', exact: true })).toBeVisible();
  });
});
