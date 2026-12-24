import { test, expect, type Page } from '@playwright/test';

interface MockDailyItem {
  attendance_id: string;
  employee: {
    employee_id: string;
    name: string;
    emp_code: string | null;
    department: string | null;
  };
  date: string;
  shift: { shift_name: string } | null;
  check_in: string | null;
  check_out: string | null;
  worked_hours: string;
  attendance_mode: string;
  attendance_status: string;
  geo_status: string | null;
  distance_from_office_meters: number | null;
  source: string;
  remote_reason: string | null;
  notes: string | null;
}

async function setupAttendanceMockApp(page: Page, appRole: 'ADMIN' | 'EMPLOYEE' = 'ADMIN') {
  const appId =
    appRole === 'ADMIN'
      ? '0344f625-a3af-42d2-85ba-d038c37077d8'
      : '19a61a8b-f0f5-4df0-b7ad-f608f071c71d';

  await page.context().grantPermissions(['geolocation']);
  await page.context().setGeolocation({ latitude: 12.9716, longitude: 77.5946 });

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

  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  let todayAttendance = {
    attendance_id: null as string | null,
    attendance_session_id: null as string | null,
    date: todayStr,
    attendance_mode: null as string | null,
    attendance_status: null as string | null,
    check_in_time: null as string | null,
    check_out_time: null as string | null,
    worked_duration_live: '00:00:00',
    worked_seconds: 0,
    live_session: false,
    shift: { shift_name: 'General Shift', start_time: '09:00', end_time: '18:00' },
    office: { office_name: 'Bengaluru HQ' },
  };

  let dailyItems: MockDailyItem[] = [
    {
      attendance_id: 'att-1',
      employee: {
        employee_id: 'emp-1',
        name: 'Asha Rao',
        emp_code: 'EMP-001',
        department: 'Engineering',
      },
      date: todayStr,
      shift: { shift_name: 'General Shift' },
      check_in: '09:05 AM',
      check_out: '06:00 PM',
      worked_hours: '8h 55m',
      attendance_mode: 'OFFICE_IN',
      attendance_status: 'PRESENT',
      geo_status: 'IN_OFFICE',
      distance_from_office_meters: 12,
      source: 'WEB',
      remote_reason: null,
      notes: 'Regular shift',
    },
  ];

  const checkInPayloads: Array<Record<string, unknown>> = [];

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
              { module_code: 'ATTENDANCE_DAILY', action_code: 'view' },
              { module_code: 'ATTENDANCE_DAILY', action_code: 'create' },
              { module_code: 'ATTENDANCE_DAILY', action_code: 'edit' },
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

    // Dashboard supporting calls
    if (path === '/employees/birthdays') return json([]);
    if (path === '/employees/new-hires') return json([]);
    if (path === '/employees/stats') {
      return json({
        total_employees: 12,
        employee_trend: '+2%',
        attendance_percent: '95%',
        attendance_trend: '+1%',
      });
    }
    if (path === '/employee/holidays') return json({ upcoming: [], all: [] });
    if (path === '/attendance/me/peers/today') return json([]);

    // Employee Clock-In / Clock-Out
    if (path === '/attendance/me/today' && method === 'GET') {
      return json(todayAttendance);
    }
    if (path === '/attendance/check-in/pre-check' && method === 'GET') {
      return json({
        is_late: true,
        late_minutes: 25,
        is_remote: false,
        require_remote_reason: false,
        distance_meters: 10,
        office_name: 'Bengaluru HQ',
        office_latitude: null,
        office_longitude: null,
        radius_meters: 100,
        shift_start: '09:00:00',
        current_time: new Date().toISOString(),
      });
    }
    if (path === '/attendance/check-in' && method === 'POST') {
      const body = req.postDataJSON() as Record<string, unknown>;
      checkInPayloads.push(body);
      todayAttendance = {
        ...todayAttendance,
        attendance_id: 'att-me-1',
        attendance_session_id: 'sess-1',
        attendance_mode: 'OFFICE_IN',
        attendance_status: 'LATE',
        check_in_time: '09:25 AM',
        live_session: true,
        worked_seconds: 5,
      };
      return json({ attendance_id: 'att-me-1' }, 201);
    }
    if (path === '/attendance/check-out' && method === 'POST') {
      todayAttendance = {
        ...todayAttendance,
        live_session: false,
        check_out_time: '06:00 PM',
        worked_duration_live: '08:35:00',
        worked_seconds: 30900,
      };
      return json({ attendance_id: 'att-me-1' });
    }

    // Admin Daily Preview & Manual Entry
    if (path === '/attendance/admin/daily-preview' && method === 'GET') {
      const search = url.searchParams.get('search')?.toLowerCase() ?? '';
      const filtered = search
        ? dailyItems.filter((item) => item.employee.name.toLowerCase().includes(search))
        : dailyItems;
      return json({
        summary: {
          present: filtered.length,
          absent: 0,
          late: 0,
          half_day: 0,
          on_leave: 0,
          missed_checkout: 0,
          office_in: filtered.length,
          remote_in: 0,
          geo_violations: 0,
        },
        items: filtered,
        pagination: { page: 1, limit: 20, total: filtered.length },
      });
    }

    if (path === '/employees' && method === 'GET') {
      return json({
        data: [
          {
            id: 'emp-1',
            firstName: 'Asha',
            lastName: 'Rao',
            email: 'asha@acme.com',
          },
          {
            id: 'emp-2',
            firstName: 'Vikram',
            lastName: 'Patel',
            email: 'vikram@acme.com',
          },
        ],
        pagination: { page: 1, limit: 1000, total: 2 },
      });
    }

    if (path === '/attendance/admin/manual-entry' && method === 'POST') {
      const body = req.postDataJSON() as {
        employee_id: string;
        date: string;
        check_in: string;
        check_out: string;
        attendance_mode: string;
        notes: string;
      };
      const empName = body.employee_id === 'emp-2' ? 'Vikram Patel' : 'Asha Rao';
      dailyItems = [
        ...dailyItems,
        {
          attendance_id: `att-${dailyItems.length + 1}`,
          employee: {
            employee_id: body.employee_id,
            name: empName,
            emp_code: body.employee_id === 'emp-2' ? 'EMP-002' : 'EMP-001',
            department: 'Engineering',
          },
          date: body.date,
          shift: { shift_name: 'General Shift' },
          check_in: body.check_in,
          check_out: body.check_out,
          worked_hours: '8h 35m',
          attendance_mode: body.attendance_mode,
          attendance_status: 'PRESENT',
          geo_status: 'IN_OFFICE',
          distance_from_office_meters: 0,
          source: 'MANUAL',
          remote_reason: null,
          notes: body.notes,
        },
      ];
      return json({ attendance_id: `att-${dailyItems.length}` }, 201);
    }

    return json({});
  });

  return { todayStr, checkInPayloads };
}

test.describe('Attendance E2E Flows', () => {
  test('employee clocks in with late reason modal and clocks out on /dashboard', async ({
    page,
  }) => {
    const { checkInPayloads } = await setupAttendanceMockApp(page, 'EMPLOYEE');

    await page.goto('/dashboard');

    const clockInBtn = page.getByRole('button', { name: 'Clock In' });
    await expect(clockInBtn).toBeEnabled();
    await clockInBtn.click();

    const lateDialog = page.getByRole('dialog');
    await expect(
      lateDialog.getByRole('heading', { name: 'Late Clock-In', exact: true }),
    ).toBeVisible();
    await lateDialog.getByLabel('Traffic/Transport Issues').check();
    await lateDialog.getByRole('button', { name: 'Clock In Anyway' }).click();

    await expect.poll(() => checkInPayloads.length).toBe(1);
    expect(checkInPayloads[0]).toMatchObject({
      device: 'WEB',
      remote_reason: 'Traffic/Transport Issues',
    });

    await expect(page.getByText(/Checked in at:/)).toBeVisible();
    await expect(page.getByText('09:25 AM')).toBeVisible();

    const clockOutBtn = page.getByRole('button', { name: 'Clock Out' });
    await expect(clockOutBtn).toBeEnabled();
    await clockOutBtn.click();

    await expect(page.getByRole('button', { name: 'Clock In' })).toBeVisible();
    await expect(page.getByText('08:35', { exact: true })).toBeVisible();
  });

  test('admin views daily attendance logs and submits a manual attendance entry on /attendance/daily', async ({
    page,
  }) => {
    const { todayStr } = await setupAttendanceMockApp(page, 'ADMIN');

    await page.goto('/attendance/daily');

    await expect(page.getByRole('heading', { name: 'Daily attendance' })).toBeVisible();
    await expect(page.getByText('Asha Rao')).toBeVisible();
    await expect(page.getByText('Regular shift')).toBeVisible();

    await page.getByRole('button', { name: /Add manual entry/i }).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('Add Manual Entry')).toBeVisible();

    await dialog.getByRole('button', { name: /Select Employee/i }).click();
    await dialog.getByText('Vikram Patel').click();

    await dialog.locator('input[type="date"]').fill(todayStr);
    await dialog
      .getByPlaceholder('Add supporting notes for this attendance update...')
      .fill('Biometric sync correction');

    await dialog.getByRole('button', { name: 'Save Entry' }).click();

    await expect(page.getByText('Manual entry saved successfully')).toBeVisible();
    await expect(dialog).toBeHidden();
    await expect(page.getByText('Vikram Patel')).toBeVisible();
    await expect(page.getByText('Biometric sync correction')).toBeVisible();
  });
});
