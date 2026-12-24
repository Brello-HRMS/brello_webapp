import { test, expect, type Page } from '@playwright/test';

interface MockCalendar {
  id: string;
  name: string;
  year: number;
  status: 'ACTIVE' | 'INACTIVE' | 'PENDING';
  is_active: boolean;
  holiday_count: number;
  created_at: string;
  updated_at: string;
}

interface MockHoliday {
  id: string;
  name: string;
  date: string;
  type: 'PUBLIC' | 'OPTIONAL' | 'COMPANY';
  color: string;
  description?: string;
}

async function setupHolidaysMockApp(page: Page, initialCalendars: MockCalendar[] = []) {
  const authCookieValue = encodeURIComponent(
    JSON.stringify({
      data: {
        access_token: 'e2e-access-token',
        defaultAppId: '0344f625-a3af-42d2-85ba-d038c37077d8',
        availableApps: [
          {
            id: '0344f625-a3af-42d2-85ba-d038c37077d8',
            name: 'ADMIN',
            priority: 1,
          },
        ],
        user: {
          id: 'user-admin',
          email: 'admin@acme.com',
          first_name: 'Acme',
          last_name: 'Admin',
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

  let calendars: MockCalendar[] = [...initialCalendars];
  const holidaysByCalendar: Record<string, MockHoliday[]> = {
    'cal-1': [
      {
        id: 'hol-1',
        name: 'Republic Day',
        date: `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-10`,
        type: 'PUBLIC',
        color: '#60A5FA',
        description: 'National holiday',
      },
    ],
  };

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
      return json([{ id: '0344f625-a3af-42d2-85ba-d038c37077d8', name: 'ADMIN', priority: 1 }]);
    }
    if (path === '/menu/permissions') {
      return json([
        { module_code: 'LEAVE_HOLIDAYS', action_code: 'view' },
        { module_code: 'LEAVE_HOLIDAYS', action_code: 'create' },
        { module_code: 'LEAVE_HOLIDAYS', action_code: 'edit' },
        { module_code: 'LEAVE_HOLIDAYS', action_code: 'delete' },
      ]);
    }
    if (path === '/menu') {
      return json([
        {
          label: 'Attendance',
          icon: 'Calendar',
          path: '/attendance/holidays',
          children: [{ label: 'Holidays', path: '/attendance/holidays' }],
        },
      ]);
    }
    if (path === '/organization/setup-status' || path === '/org-setup/status') {
      return json({ completionPercentage: 100 });
    }
    if (path.startsWith('/notifications')) {
      return json({ items: [], unreadCount: 0, total: 0 });
    }

    if (path === '/holidays/calendars' && method === 'GET') {
      return json(calendars);
    }

    if (path === '/holidays/calendars' && method === 'POST') {
      const body = req.postDataJSON() as { name: string; year: number };
      const now = new Date().toISOString();
      const created: MockCalendar = {
        id: `cal-${calendars.length + 1}`,
        name: body.name,
        year: body.year,
        status: 'ACTIVE',
        is_active: true,
        holiday_count: 0,
        created_at: now,
        updated_at: now,
      };
      calendars = [...calendars, created];
      holidaysByCalendar[created.id] = [];
      return json(created, 201);
    }

    const updateMatch = path.match(/^\/holidays\/calendars\/([^/]+)$/);
    if (updateMatch && method === 'PATCH') {
      const calId = updateMatch[1];
      const body = req.postDataJSON() as { name?: string; year?: number };
      calendars = calendars.map((c) =>
        c.id === calId
          ? {
              ...c,
              name: body.name ?? c.name,
              year: body.year ?? c.year,
              updated_at: new Date().toISOString(),
            }
          : c,
      );
      const updated = calendars.find((c) => c.id === calId);
      return json(updated);
    }

    if (updateMatch && method === 'DELETE') {
      const calId = updateMatch[1];
      calendars = calendars.filter((c) => c.id !== calId);
      return json({ success: true });
    }

    const activateMatch = path.match(/^\/holidays\/calendars\/([^/]+)\/activate$/);
    if (activateMatch && method === 'POST') {
      const calId = activateMatch[1];
      calendars = calendars.map((c) =>
        c.id === calId
          ? { ...c, is_active: !c.is_active, status: c.is_active ? 'INACTIVE' : 'ACTIVE' }
          : c,
      );
      return json(calendars.find((c) => c.id === calId));
    }

    const monthViewMatch = path.match(/^\/holidays\/calendars\/([^/]+)\/month-view$/);
    if (monthViewMatch && method === 'GET') {
      const calId = monthViewMatch[1];
      const list = holidaysByCalendar[calId] ?? [];
      const daysMap = new Map<string, MockHoliday[]>();
      for (const h of list) {
        const existing = daysMap.get(h.date) ?? [];
        daysMap.set(h.date, [...existing, h]);
      }
      const days = Array.from(daysMap.entries()).map(([date, holidays]) => ({
        date,
        holidays,
      }));
      return json({ days });
    }

    const holidaysMatch = path.match(/^\/holidays\/calendars\/([^/]+)\/holidays$/);
    if (holidaysMatch && method === 'GET') {
      return json(holidaysByCalendar[holidaysMatch[1]] ?? []);
    }

    if (holidaysMatch && method === 'POST') {
      const calId = holidaysMatch[1];
      const body = req.postDataJSON() as {
        name: string;
        date: string;
        type: 'PUBLIC' | 'OPTIONAL' | 'COMPANY';
        color: string;
        description?: string;
      };
      const existing = holidaysByCalendar[calId] ?? [];
      const created: MockHoliday = {
        id: `hol-${existing.length + 1}`,
        name: body.name,
        date: body.date,
        type: body.type,
        color: body.color,
        description: body.description,
      };
      holidaysByCalendar[calId] = [...existing, created];
      calendars = calendars.map((c) =>
        c.id === calId ? { ...c, holiday_count: holidaysByCalendar[calId].length } : c,
      );
      return json(created, 201);
    }

    return json({});
  });
}

test.describe('Holidays E2E Flows', () => {
  test('admin creates a holiday calendar, edits it via modal, and verifies updated name renders', async ({
    page,
  }) => {
    const currentYear = String(new Date().getFullYear());
    await setupHolidaysMockApp(page, []);

    await page.goto('/attendance/holidays');

    await expect(page.getByRole('heading', { name: 'No calendars yet' })).toBeVisible();
    await page.getByRole('button', { name: 'Add calendar', exact: true }).click();

    const createDialog = page.getByRole('dialog');
    await expect(createDialog.getByText('Add calendar', { exact: true })).toBeVisible();
    await createDialog.getByPlaceholder(`Holidays ${currentYear}`).fill(`India - ${currentYear}`);
    await createDialog.locator('select').selectOption(currentYear);
    await createDialog.getByRole('button', { name: 'Create calendar' }).click();

    await expect(page.getByRole('heading', { name: 'Holidays' })).toBeVisible();
    await expect(page.getByText('India', { exact: true })).toBeVisible();
    await expect(page.getByText('0 holidays scheduled')).toBeVisible();

    await page.getByRole('button', { name: 'Calendar actions' }).click();
    await page.getByText('Edit name or year', { exact: true }).click();

    const editDialog = page.getByRole('dialog');
    await expect(editDialog.getByText('Edit calendar', { exact: true })).toBeVisible();
    const nameInput = editDialog.getByPlaceholder(`Holidays ${currentYear}`);
    await nameInput.fill(`India HQ - ${currentYear}`);
    await editDialog.getByRole('button', { name: 'Save changes' }).click();

    await expect(page.getByText('India HQ', { exact: true })).toBeVisible();
  });

  test('admin navigates to calendar view, inspects holidays in calendar/list views, and adds a holiday', async ({
    page,
  }) => {
    const currentYear = new Date().getFullYear();
    const nowIso = new Date().toISOString();
    await setupHolidaysMockApp(page, [
      {
        id: 'cal-1',
        name: `India - ${currentYear}`,
        year: currentYear,
        status: 'ACTIVE',
        is_active: true,
        holiday_count: 1,
        created_at: nowIso,
        updated_at: nowIso,
      },
    ]);

    await page.goto('/attendance/holidays');

    await expect(page.getByText('1 holiday scheduled')).toBeVisible();
    await page.getByText('India', { exact: true }).click();

    await expect(page).toHaveURL(/\/attendance\/holidays\/cal-1$/);
    await expect(page.getByRole('heading', { name: `India - ${currentYear}` })).toBeVisible();
    await expect(page.getByText(`1 holiday in ${currentYear}`)).toBeVisible();

    // Calendar view shows the holiday; list view (the default) shows it as a row
    await page.getByRole('button', { name: 'Calendar view' }).click();
    await expect(page.getByText('Republic Day')).toBeVisible();
    await page.getByRole('button', { name: 'List view' }).click();
    await expect(page.getByRole('cell', { name: 'Republic Day', exact: true })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Public', exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Add holiday', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('Add holiday', { exact: true })).toBeVisible();
    await dialog.getByPlaceholder('e.g. Christmas Day').fill('Founders Day');
    await dialog.getByText('15', { exact: true }).first().click();
    await dialog.getByRole('button', { name: 'Save holiday', exact: true }).click();

    await expect(page.getByRole('cell', { name: 'Founders Day', exact: true })).toBeVisible();
  });
});
