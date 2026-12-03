import { test, expect, type Page } from '@playwright/test';

async function setupSearchMockApp(page: Page) {
  const appId = '0344f625-a3af-42d2-85ba-d038c37077d8';
  const authCookieValue = encodeURIComponent(
    JSON.stringify({
      data: {
        access_token: 'e2e-access-token',
        defaultAppId: appId,
        availableApps: [{ id: appId, name: 'ADMIN', priority: 1 }],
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

  let recentSearches = [
    {
      id: 'rs-1',
      query: null,
      entity_id: 'emp-recent',
      entity_type: 'employee',
      title: 'Recent Priya',
      route: '/employee/profile/emp-recent',
      created_at: '2026-12-01T10:00:00Z',
    },
  ];

  await page.route('**/*', async (route) => {
    const req = route.request();
    const url = req.url();
    if (!url.includes('/api/v1')) {
      return route.continue();
    }

    const parsedUrl = new URL(url);
    const path = parsedUrl.pathname.replace(/^\/api\/v1/, '');
    const method = req.method();
    const json = (data: unknown, status = 200) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data, timestamp: new Date().toISOString() }),
      });

    if (path === '/auth/apps') {
      return json([{ id: appId, name: 'ADMIN', priority: 1 }]);
    }
    if (path === '/menu/permissions') {
      return json([
        { module_code: 'EMP_DIRECTORY', action_code: 'view' },
        { module_code: 'ORG_DEPARTMENTS', action_code: 'view' },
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
    if (path.startsWith('/attendance/admin/daily-preview')) {
      return json({
        summary: {
          absent: 0,
          on_leave: 0,
          remote_in: 0,
          office_in: 0,
          half_day: 0,
          late: 0,
        },
        items: [],
        pagination: { page: 1, limit: 20, total: 0 },
      });
    }
    if (path.startsWith('/dashboard') || path.startsWith('/attendance')) {
      return json({ items: [], data: [] });
    }

    if (path === '/search/recent' && method === 'GET') {
      return json(recentSearches);
    }
    if (path === '/search/recent' && method === 'POST') {
      return json({}, 201);
    }
    if (path === '/search/recent' && method === 'DELETE') {
      recentSearches = [];
      return route.fulfill({ status: 204, body: '' });
    }
    if (path.startsWith('/search/recent/') && method === 'DELETE') {
      const id = path.split('/').pop();
      recentSearches = recentSearches.filter((r) => r.id !== id);
      return route.fulfill({ status: 204, body: '' });
    }

    if (path === '/search' && method === 'GET') {
      const mod = parsedUrl.searchParams.get('module');
      if (mod === 'departments') {
        return json({ modules: [], results: [] });
      }
      return json({
        modules: [{ label: 'Departments', route: '/organisation/department' }],
        results: [
          {
            id: 'doc-1',
            entity_id: 'dep-1',
            entity_type: 'department',
            module_key: 'departments',
            title: 'Engineering',
            subtitle: 'Platform Team',
            route: '/organisation/departments/dep-1',
            permissions: ['ORG_DEPARTMENTS'],
            metadata: {},
          },
          {
            id: 'doc-2',
            entity_id: 'emp-1',
            entity_type: 'employee',
            module_key: 'employees',
            title: 'Eng Lead Asha',
            subtitle: 'asha@acme.com',
            route: '/employee/profile/emp-1',
            permissions: ['EMP_DIRECTORY'],
            metadata: {},
          },
        ],
      });
    }

    return json({});
  });
}

test.describe('Global Search E2E Flows', () => {
  test('opens search via shortcut, manages recent searches, recovers empty filter, and navigates', async ({
    page,
  }) => {
    await setupSearchMockApp(page);
    await page.goto('/dashboard');

    await page.keyboard.press('Control+/');
    const dialog = page.getByRole('dialog', { name: 'Global search' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('Recent Priya')).toBeVisible();

    await dialog.getByRole('button', { name: 'Clear all' }).click();
    await expect(dialog.getByText(/Start typing to search/i)).toBeVisible();

    const searchInput = dialog.getByRole('textbox', { name: 'Global search' });
    await searchInput.fill('Eng');

    await expect(dialog.getByRole('option', { name: /Engineering/i })).toBeVisible();
    await dialog.getByRole('button', { name: 'Departments' }).last().click();
    await expect(dialog.getByText('No results found in Departments')).toBeVisible();

    await dialog.getByRole('button', { name: 'All' }).click();
    await expect(dialog.getByRole('option', { name: /Eng Lead Asha/i })).toBeVisible();

    await dialog.getByRole('option', { name: /Engineering/i }).click();
    await expect(page).toHaveURL(/\/organisation\/department\/dep-1$/);
  });
});
