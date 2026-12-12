import type { Page, Route } from '@playwright/test';

export type MockRole = 'ADMIN' | 'EMPLOYEE';

export const ADMIN_APP_ID = '0344f625-a3af-42d2-85ba-d038c37077d8';
export const EMPLOYEE_APP_ID = '19a61a8b-f0f5-4df0-b7ad-f608f071c71d';

const ALL_MODULES = [
  'DASHBOARD',
  'EMP_DIRECTORY',
  'EMP_PROFILE_ADMIN',
  'EMP_PROFILE',
  'ORG_POLICIES',
  'COMPANY_POLICY',
  'EMP_POLICY',
  'ANNOUNCEMENT',
  'EMP_ANNOUNCEMENT',
  'ACCESS_ROLES',
  'ACCESS_USERS',
  'ACCESS_PERMISSIONS',
  'OFFER_MANAGEMENT',
  'OFFER_APPROVALS',
  'OFFER_CANDIDATES',
  'PROJECT_TIMESHEET',
  'EMP_TIMESHEET',
  'LEAVE_HOLIDAYS',
];

const ALL_ACTIONS = ['view', 'create', 'edit', 'delete', 'approve', 'export', 'activate', 'clone'];

export const jsonResponse = (route: Route, data: unknown, status = 200) =>
  route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(
      status >= 400 ? data : { success: true, data, timestamp: new Date().toISOString() },
    ),
  });

export async function setAuthCookie(page: Page, role: MockRole = 'ADMIN') {
  const appId = role === 'ADMIN' ? ADMIN_APP_ID : EMPLOYEE_APP_ID;
  const authCookieValue = encodeURIComponent(
    JSON.stringify({
      data: {
        access_token: 'e2e-access-token',
        defaultAppId: appId,
        availableApps: [{ id: appId, name: role, priority: 1 }],
        user: {
          id: role === 'ADMIN' ? 'user-admin' : 'user-emp',
          email: role === 'ADMIN' ? 'admin@acme.com' : 'asha@acme.com',
          first_name: role === 'ADMIN' ? 'Acme' : 'Asha',
          last_name: role === 'ADMIN' ? 'Admin' : 'Rao',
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
}

export interface ApiMockContext {
  path: string;
  method: string;
  url: URL;
  req: ReturnType<Route['request']>;
  route: Route;
  json: (data: unknown, status?: number) => Promise<void>;
}

/**
 * Sets up the auth cookie + common app-shell API mocks, delegating module-specific
 * routes to `handleRoute`. Unmatched `/api/v1/**` calls return empty JSON `[]` or `{}`
 * so unrelated shell queries never stall.
 */
export async function setupMockApp(
  page: Page,
  options: {
    role?: MockRole;
    handleRoute?: (ctx: ApiMockContext) => Promise<boolean | void> | boolean | void;
  } = {},
) {
  const role = options.role ?? 'ADMIN';
  const appId = role === 'ADMIN' ? ADMIN_APP_ID : EMPLOYEE_APP_ID;
  await setAuthCookie(page, role);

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

    const json = (data: unknown, status = 200) => jsonResponse(route, data, status);

    if (options.handleRoute) {
      const handled = await options.handleRoute({ path, method, url, req, route, json });
      if (handled === true) return;
    }

    if (path === '/auth/apps') {
      return json([{ id: appId, name: role, priority: 1 }]);
    }
    if (path === '/menu/permissions') {
      return json(
        ALL_MODULES.flatMap((module_code) =>
          ALL_ACTIONS.map((action_code) => ({ module_code, action_code })),
        ),
      );
    }
    if (path === '/menu') {
      return json([
        { label: 'Dashboard', icon: 'Home', path: '/dashboard' },
        { label: 'Employees', icon: 'Users', path: '/employee/directory' },
      ]);
    }
    if (path === '/organization/setup-status' || path === '/org-setup/status') {
      return json({ completionPercentage: 100 });
    }
    if (path.startsWith('/notifications')) {
      return json({ items: [], unreadCount: 0, total: 0 });
    }
    if (path === '/departments') {
      return json({ data: [], meta: { total: 0, page: 1, limit: 100, totalPages: 1 } });
    }
    if (path === '/employees/dropdown') {
      return json([]);
    }

    return json({});
  });
}
