import { test, expect } from '@playwright/test';

import { ADMIN_APP_ID, setupMockApp } from './helpers/mockBootstrap';

test.describe('Admin Access Control, Announcements, Policies & Timesheet Approvals E2E', () => {
  test('deletes a role via WarningModal without native browser dialogs', async ({ page }) => {
    let dialogTriggered = false;
    page.on('dialog', () => {
      dialogTriggered = true;
    });

    let roles = [
      {
        id: 'role-1',
        name: 'Payroll Reviewer',
        description: 'Reviews monthly payroll runs',
        app_id: ADMIN_APP_ID,
        app: { id: ADMIN_APP_ID, name: 'ADMIN' },
        created_at: '2026-01-01T00:00:00.000Z',
        updated_at: '2026-01-01T00:00:00.000Z',
      },
    ];

    await setupMockApp(page, {
      role: 'ADMIN',
      handleRoute: ({ path, method, json }) => {
        if (path === '/roles' && method === 'GET') {
          return json({
            data: roles,
            meta: { total: roles.length, page: 1, limit: 100, totalPages: 1 },
          }).then(() => true);
        }
        const deleteMatch = path.match(/^\/roles\/([^/]+)$/);
        if (deleteMatch && method === 'DELETE') {
          roles = roles.filter((r) => r.id !== deleteMatch[1]);
          return json({ deleted: true }).then(() => true);
        }
        return false;
      },
    });

    await page.goto('/access/roles');

    await expect(page.getByText('Payroll Reviewer')).toBeVisible();
    await page.getByRole('button', { name: 'Delete' }).click();

    await expect(page.getByRole('heading', { name: 'Delete role?' })).toBeVisible();
    await expect(page.getByText(/"Payroll Reviewer" will be deleted/i)).toBeVisible();

    await page.getByRole('button', { name: 'Delete', exact: true }).last().click();

    await expect(page.getByText('Payroll Reviewer')).toHaveCount(0);
    expect(dialogTriggered).toBe(false);
  });

  test('removes user role mapping via WarningModal on /access/users', async ({ page }) => {
    let userRoleMaps = [
      {
        id: 'urm-1',
        user_id: 'usr-9',
        role_id: 'role-1',
        organization_id: 'org-1',
        created_at: '2026-01-01T00:00:00.000Z',
        role: { id: 'role-1', name: 'HR Manager', description: 'Manages HR', app_id: ADMIN_APP_ID },
        user: {
          id: 'usr-9',
          first_name: 'Neha',
          last_name: 'Kulkarni',
          email: 'neha@acme.com',
          department: { id: 'dept-1', name: 'People Ops' },
        },
      },
    ];

    await setupMockApp(page, {
      role: 'ADMIN',
      handleRoute: ({ path, method, json }) => {
        if (path === '/roles' && method === 'GET') {
          return json({
            data: [{ id: 'role-1', name: 'HR Manager' }],
            meta: { total: 1, page: 1, limit: 100, totalPages: 1 },
          }).then(() => true);
        }
        if (path === '/user-role-maps' && method === 'GET') {
          return json({
            data: userRoleMaps,
            meta: { total: userRoleMaps.length, page: 1, limit: 10, totalPages: 1 },
          }).then(() => true);
        }
        const deleteMatch = path.match(/^\/user-role-maps\/([^/]+)$/);
        if (deleteMatch && method === 'DELETE') {
          userRoleMaps = userRoleMaps.filter((m) => m.id !== deleteMatch[1]);
          return json({ deleted: true }).then(() => true);
        }
        return false;
      },
    });

    await page.goto('/access/users');

    await expect(page.getByText('Neha Kulkarni')).toBeVisible();
    await page.getByRole('button', { name: 'Delete' }).click();

    await expect(page.getByRole('heading', { name: 'Remove access?' })).toBeVisible();
    await expect(page.getByText(/Neha Kulkarni will lose all their roles/i)).toBeVisible();
    await page.getByRole('button', { name: 'Remove', exact: true }).click();

    await expect(page.getByText('Neha Kulkarni')).toHaveCount(0);
  });

  test('publishes draft announcement via WarningModal confirmation', async ({ page }) => {
    let announcements = [
      {
        id: 'ann-1',
        title: 'Annual Townhall 2026',
        description_html: '<p>Join us this Friday at 4 PM.</p>',
        priority: 'IMPORTANT',
        publish_type: 'INSTANT',
        status: 'DRAFT',
        audience_type: 'ALL',
        scheduled_at: null,
        published_at: null,
        read_count: 0,
        target_count: 25,
        created_at: '2026-06-01T10:00:00.000Z',
      },
    ];

    await setupMockApp(page, {
      role: 'ADMIN',
      handleRoute: ({ path, method, json }) => {
        if (path === '/announcements' && method === 'GET') {
          return json({
            items: announcements,
            pagination: { total: announcements.length, page: 1, limit: 10, totalPages: 1 },
          }).then(() => true);
        }
        const pubMatch = path.match(/^\/announcements\/([^/]+)\/publish$/);
        if (pubMatch && method === 'POST') {
          announcements = announcements.map((a) =>
            a.id === pubMatch[1]
              ? { ...a, status: 'PUBLISHED', published_at: '2026-06-01T11:00:00.000Z' }
              : a,
          );
          return json(announcements[0]).then(() => true);
        }
        return false;
      },
    });

    await page.goto('/announcements');

    await expect(page.getByText('Annual Townhall 2026')).toBeVisible();
    const row = page.getByRole('row', { name: /Annual Townhall 2026/ });
    await expect(row.getByRole('cell', { name: 'Draft', exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Actions for Annual Townhall 2026' }).click();
    await page.getByRole('button', { name: 'Publish now' }).click();
    await expect(page.getByRole('heading', { name: 'Publish now?' })).toBeVisible();
    await page.getByRole('button', { name: 'Publish now', exact: true }).last().click();

    await expect(row.getByRole('cell', { name: 'Published', exact: true })).toBeVisible();
  });

  test('displays grouped policies and searches on /organisation/policy', async ({ page }) => {
    await setupMockApp(page, {
      role: 'ADMIN',
      handleRoute: ({ path, method, json }) => {
        if (path === '/policies/grouped' && method === 'GET') {
          return json([
            {
              type_id: 'pt-1',
              type_name: 'Leave & Time Off',
              icon: 'calendar',
              policies: [
                {
                  id: 'pol-1',
                  title: 'Work From Home Policy',
                  description: 'Hybrid and remote guidelines',
                  content: '<p>Employees may work remotely 2 days per week.</p>',
                  status: 'ACTIVE',
                },
                {
                  id: 'pol-2',
                  title: 'Code of Conduct',
                  description: 'Workplace standards and ethics',
                  content: '<p>Respect and professionalism across all teams.</p>',
                  status: 'ACTIVE',
                },
              ],
            },
          ]).then(() => true);
        }
        if (path === '/policy-types' && method === 'GET') {
          return json([{ id: 'pt-1', name: 'Leave & Time Off', icon: 'calendar' }]).then(
            () => true,
          );
        }
        return false;
      },
    });

    await page.goto('/organisation/policy');

    await expect(page.getByText('Work From Home Policy')).toBeVisible();
    await expect(page.getByText('Code of Conduct')).toBeVisible();

    await page.getByPlaceholder(/Search/i).fill('Conduct');
    await expect(page.getByText('Code of Conduct')).toBeVisible();
    await expect(page.getByText('Work From Home Policy')).toHaveCount(0);
  });

  test('manager approves and rejects team timesheet entries in Team Approvals tab', async ({
    page,
  }) => {
    let entries = [
      {
        id: 'ts-1',
        employee_name: 'Asha Rao',
        project_name: 'Core Platform',
        entry_date: '2026-06-10',
        worked_hours: '08:00',
        task_description: 'Implemented billing webhook verification',
        submission_status: 'SUBMITTED',
      },
      {
        id: 'ts-2',
        employee_name: 'Vikram Mehta',
        project_name: 'Mobile App',
        entry_date: '2026-06-11',
        worked_hours: '06:00',
        task_description: 'Offline sync spike',
        submission_status: 'SUBMITTED',
      },
    ];
    let rejectedReason: string | undefined;

    await setupMockApp(page, {
      role: 'ADMIN',
      handleRoute: ({ path, method, req, json }) => {
        if (path === '/timesheet/dashboard' && method === 'GET') {
          return json({
            project_count: 2,
            hours_this_week: '14:00',
            hours_this_month: '80:00',
          }).then(() => true);
        }
        if (path === '/timesheet/projects' && method === 'GET') {
          return json([{ project_id: 'proj-1', project_name: 'Core Platform' }]).then(() => true);
        }
        if (path === '/timesheet/calendar' && method === 'GET') {
          return json({ calendar: [] }).then(() => true);
        }
        if (path === '/timesheet/admin/entries' && method === 'GET') {
          return json({ items: entries }).then(() => true);
        }
        const approveMatch = path.match(/^\/timesheet\/([^/]+)\/approve$/);
        if (approveMatch && method === 'POST') {
          entries = entries.filter((e) => e.id !== approveMatch[1]);
          return json({ success: true, submission_status: 'APPROVED' }).then(() => true);
        }
        const rejectMatch = path.match(/^\/timesheet\/([^/]+)\/reject$/);
        if (rejectMatch && method === 'POST') {
          const body = req.postDataJSON() as { reason?: string };
          rejectedReason = body.reason;
          entries = entries.filter((e) => e.id !== rejectMatch[1]);
          return json({ success: true, submission_status: 'REJECTED' }).then(() => true);
        }
        return false;
      },
    });

    await page.goto('/project/timesheet');

    await page.getByRole('button', { name: 'Team approvals' }).click();
    await expect(page.getByRole('heading', { name: 'Team timesheets' })).toBeVisible();
    await expect(page.getByText('Asha Rao')).toBeVisible();
    await expect(page.getByText('Vikram Mehta')).toBeVisible();

    await page.getByRole('button', { name: 'Approve' }).first().click();
    await expect(page.getByText('Asha Rao')).toHaveCount(0);

    await page.getByRole('button', { name: 'Reject' }).first().click();
    await expect(page.getByRole('heading', { name: 'Reject timesheet entry?' })).toBeVisible();
    await page.getByPlaceholder('Reason (optional)').fill('Please split by task');
    await page.getByRole('button', { name: 'Reject', exact: true }).last().click();

    expect(rejectedReason).toBe('Please split by task');
    await expect(page.getByText('Nothing to approve — you are all caught up.')).toBeVisible();
  });
});
