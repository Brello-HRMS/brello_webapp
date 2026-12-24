import { test, expect } from '@playwright/test';

import { ADMIN_APP_ID, jsonResponse } from './helpers/mockBootstrap';

test.describe('Authentication & Onboarding E2E', () => {
  test('OTP login sends OTP, verifies code, and redirects to /dashboard', async ({ page }) => {
    let otpEmail: string | null = null;
    let verifyPayload: { email?: string; otp?: string } | null = null;

    await page.route('**/api/v1/**', async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const path = url.pathname.replace(/^\/api\/v1/, '');

      if (path === '/auth/login/send-otp' && req.method() === 'POST') {
        const body = req.postDataJSON() as { email: string };
        otpEmail = body.email;
        return jsonResponse(route, { sent: true });
      }
      if (path === '/auth/login/verify-otp' && req.method() === 'POST') {
        verifyPayload = req.postDataJSON() as { email?: string; otp?: string };
        return jsonResponse(route, {
          access_token: 'e2e-jwt-token',
          defaultAppId: ADMIN_APP_ID,
          availableApps: [{ id: ADMIN_APP_ID, name: 'ADMIN', priority: 1 }],
          setup_required: false,
          user: {
            id: 'user-admin',
            email: verifyPayload.email,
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
    await expect(page.getByPlaceholder('Enter your password')).toHaveCount(0);
    await page.getByPlaceholder('example@company.com').fill('asha@acme.com');
    await page.getByRole('button', { name: 'Send code' }).click();

    await expect(page).toHaveURL(/\/auth\/otp$/);
    expect(otpEmail).toBe('asha@acme.com');

    const otpInputs = page.locator('input');
    for (let i = 0; i < 6; i++) {
      await otpInputs.nth(i).fill(String(i + 1));
    }

    await expect(page).toHaveURL(/\/dashboard$/);
    expect(verifyPayload).toMatchObject({ email: 'asha@acme.com', otp: '123456' });
  });

  test('register page submits OTP-only registration with URL plan_id', async ({ page }) => {
    let registerPayload: Record<string, unknown> | null = null;
    await page.route('**/api/v1/**', async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const path = url.pathname.replace(/^\/api\/v1/, '');
      if (path === '/plans/plan-1') {
        return jsonResponse(route, {
          id: 'plan-1',
          name: 'Starter',
          price: 0,
          enterprise_id: 'ent-1',
        });
      }
      if (path === '/leads/register' && req.method() === 'POST') {
        registerPayload = req.postDataJSON() as Record<string, unknown>;
        return jsonResponse(route, { success: true });
      }
      return jsonResponse(route, {});
    });

    await page.goto('/auth/register?plan_id=plan-1');

    const textInputs = page.locator('input');
    await textInputs.nth(0).fill('Priya');
    await textInputs.nth(1).fill('Nair');
    await textInputs.nth(2).fill('priya@acme.com');
    await textInputs.nth(3).fill('9876543210');
    await page.locator('#terms').check();

    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page).toHaveURL(/\/auth\/otp$/);
    expect(registerPayload).toMatchObject({
      first_name: 'Priya',
      last_name: 'Nair',
      email: 'priya@acme.com',
      plan_id: 'plan-1',
    });
    expect(registerPayload).not.toHaveProperty('password');
  });
});
