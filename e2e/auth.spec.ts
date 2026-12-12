import { test, expect } from '@playwright/test';

import { ADMIN_APP_ID, jsonResponse } from './helpers/mockBootstrap';

test.describe('Authentication & Onboarding E2E', () => {
  test('password login signs in and redirects to /dashboard', async ({ page }) => {
    let loginPayload: { email?: string; password?: string } | null = null;

    await page.route('**/api/v1/**', async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const path = url.pathname.replace(/^\/api\/v1/, '');

      if (path === '/auth/login' && req.method() === 'POST') {
        loginPayload = req.postDataJSON() as { email?: string; password?: string };
        return jsonResponse(route, {
          access_token: 'e2e-jwt-token',
          defaultAppId: ADMIN_APP_ID,
          availableApps: [{ id: ADMIN_APP_ID, name: 'ADMIN', priority: 1 }],
          setup_required: false,
          user: {
            id: 'user-admin',
            email: loginPayload.email,
            first_name: 'Acme',
            last_name: 'Admin',
            enterprise_id: 'ent-1',
            organization_id: 'org-1',
            is_platform_admin: false,
          },
        });
      }

      if (path === '/auth/apps') {
        return jsonResponse(route, [{ id: ADMIN_APP_ID, name: 'ADMIN', priority: 1 }]);
      }
      if (path === '/menu/permissions') {
        return jsonResponse(route, [{ module_code: 'DASHBOARD', action_code: 'view' }]);
      }
      if (path === '/menu') {
        return jsonResponse(route, [{ label: 'Dashboard', icon: 'Home', path: '/dashboard' }]);
      }
      if (path === '/organization/setup-status' || path === '/org-setup/status') {
        return jsonResponse(route, { completionPercentage: 100 });
      }
      if (path.startsWith('/notifications')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: { items: [], unreadCount: 0, total: 0 } }),
        });
      }
      return jsonResponse(route, {});
    });

    await page.goto('/auth/login');
    await page.getByRole('button', { name: 'Sign in with Password instead' }).click();

    await page.getByPlaceholder('example@company.com').fill('admin@acme.com');
    await page.getByPlaceholder('Enter your password').fill('Secret@123');
    await page.getByRole('button', { name: 'Sign In', exact: true }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
    expect(loginPayload).toMatchObject({ email: 'admin@acme.com', password: 'Secret@123' });
  });

  test('OTP login sends OTP and transitions to /auth/otp', async ({ page }) => {
    let otpEmail: string | null = null;

    await page.route('**/api/v1/**', async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const path = url.pathname.replace(/^\/api\/v1/, '');

      if (path === '/auth/login/send-otp' && req.method() === 'POST') {
        const body = req.postDataJSON() as { email: string };
        otpEmail = body.email;
        return jsonResponse(route, { sent: true });
      }
      return jsonResponse(route, {});
    });

    await page.goto('/auth/login');
    await page.getByPlaceholder('example@company.com').fill('asha@acme.com');
    await page.getByRole('button', { name: 'Send OTP' }).click();

    await expect(page).toHaveURL(/\/auth\/otp$/);
    expect(otpEmail).toBe('asha@acme.com');
  });

  test('forgot password completes two-step OTP reset and navigates to login', async ({ page }) => {
    let resetPayload: { email?: string; otp?: string; new_password?: string } | null = null;

    await page.route('**/api/v1/**', async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const path = url.pathname.replace(/^\/api\/v1/, '');

      if (path === '/auth/forgot-password' && req.method() === 'POST') {
        return jsonResponse(route, { sent: true });
      }
      if (path === '/auth/verify-otp' && req.method() === 'POST') {
        resetPayload = req.postDataJSON() as {
          email?: string;
          otp?: string;
          new_password?: string;
        };
        return jsonResponse(route, { updated: true });
      }
      return jsonResponse(route, {});
    });

    await page.goto('/auth/forgot-password');
    await page.getByPlaceholder('example@company.com').fill('asha@acme.com');
    await page.getByRole('button', { name: 'Send Reset OTP' }).click();

    await expect(page.getByPlaceholder('123456')).toBeVisible();
    await page.getByPlaceholder('123456').fill('654321');
    await page.getByPlaceholder('At least 8 chars (A-Z, a-z, 0-9, symbol)').fill('StrongPass@1');
    await page.getByRole('button', { name: 'Reset Password' }).click();

    await expect(page).toHaveURL(/\/auth\/login$/);
    expect(resetPayload).toEqual({
      email: 'asha@acme.com',
      otp: '654321',
      new_password: 'StrongPass@1',
    });
  });

  test('register page validates mismatched passwords before submitting', async ({ page }) => {
    await page.route('**/api/v1/**', async (route) => {
      const url = new URL(route.request().url());
      const path = url.pathname.replace(/^\/api\/v1/, '');
      if (path === '/plans') {
        return jsonResponse(route, [
          { id: 'plan-1', name: 'Starter', price: 0, enterprise_id: 'ent-1' },
        ]);
      }
      return jsonResponse(route, {});
    });

    await page.goto('/auth/register');

    const textInputs = page.locator('input');
    await textInputs.nth(0).fill('Priya');
    await textInputs.nth(1).fill('Nair');
    await textInputs.nth(2).fill('priya@acme.com');
    await textInputs.nth(3).fill('9876543210');
    await textInputs.nth(4).fill('StrongPass@1');
    await textInputs.nth(5).fill('Mismatch@1');
    await page.locator('#terms').check();

    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByText('Passwords do not match')).toBeVisible();
  });
});
