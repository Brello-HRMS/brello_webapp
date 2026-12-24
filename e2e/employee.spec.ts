import { test, expect } from '@playwright/test';

import { setupMockApp } from './helpers/mockBootstrap';

test.describe('Employee Directory & Self-Service Profile E2E', () => {
  test('admin searches directory and deletes an employee via WarningModal', async ({ page }) => {
    let employees = [
      {
        id: 'emp-101',
        firstName: 'Asha',
        lastName: 'Rao',
        email: 'asha@acme.com',
        status: 'ACTIVE',
        avatar: null,
        memberAvatars: [],
        department: 'Engineering',
        type: 'Full-time',
        role: 'Senior Engineer',
      },
      {
        id: 'emp-102',
        firstName: 'Vikram',
        lastName: 'Mehta',
        email: 'vikram@acme.com',
        status: 'ACTIVE',
        avatar: null,
        memberAvatars: [],
        department: 'Product',
        type: 'Full-time',
        role: 'Product Manager',
      },
    ];

    await setupMockApp(page, {
      role: 'ADMIN',
      handleRoute: ({ path, method, url, json }) => {
        if (path === '/employees' && method === 'GET') {
          const search = (url.searchParams.get('search') || '').toLowerCase();
          const filtered = search
            ? employees.filter((e) =>
                `${e.firstName} ${e.lastName} ${e.email}`.toLowerCase().includes(search),
              )
            : employees;
          return json({
            data: filtered,
            meta: { total: filtered.length, page: 1, limit: 10, totalPages: 1 },
          }).then(() => true);
        }

        const deleteMatch = path.match(/^\/employees\/([^/]+)$/);
        if (deleteMatch && method === 'DELETE') {
          const targetId = deleteMatch[1];
          employees = employees.filter((e) => e.id !== targetId);
          return json({ deleted: true }).then(() => true);
        }

        return false;
      },
    });

    await page.goto('/employee/directory');

    await expect(page.getByText('Asha Rao')).toBeVisible();
    await expect(page.getByText('Vikram Mehta')).toBeVisible();

    const searchInput = page.getByPlaceholder(/Search/i).first();
    await searchInput.fill('Vikram');

    await expect(page.getByText('Vikram Mehta')).toBeVisible();
    await expect(page.getByText('Asha Rao')).toHaveCount(0);

    await page.getByRole('button', { name: 'Actions for Vikram Mehta' }).click();
    await page.getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Delete Vikram Mehta?' })).toBeVisible();

    await page.getByRole('button', { name: 'Delete employee', exact: true }).click();
    await expect(page.getByText('Vikram Mehta')).toHaveCount(0);
  });

  test('employee updates personal address on /profile without password tab', async ({ page }) => {
    let presentAddress = '12 MG Road, Bengaluru';

    await setupMockApp(page, {
      role: 'EMPLOYEE',
      handleRoute: ({ path, method, req, json }) => {
        if (path === '/employees/me' && method === 'GET') {
          return json({
            id: 'emp-101',
            firstName: 'Asha',
            lastName: 'Rao',
            email: 'asha@acme.com',
            phone: '9876543210',
            profile: {
              dob: '1996-05-12',
              gender: 'FEMALE',
              address: presentAddress,
              workModel: 'HYBRID',
            },
            department: { name: 'Engineering' },
            designation: { name: 'Senior Engineer' },
            documents: [],
            educations: [],
            experiences: [],
            emergencyContacts: [],
          }).then(() => true);
        }

        if (path === '/employees/me/personal' && method === 'PATCH') {
          const body = req.postDataJSON() as { presentAddress?: string };
          if (body.presentAddress) {
            presentAddress = body.presentAddress;
          }
          return json({ updated: true }).then(() => true);
        }

        return false;
      },
    });

    await page.goto('/profile');

    const personal = page.getByRole('region', { name: 'Personal info' });
    await expect(personal.getByRole('heading', { name: 'Personal info' })).toBeVisible();
    await personal.getByRole('button', { name: 'Edit', exact: true }).click();

    await personal.locator('#personal-presentAddress').fill('99 Indiranagar, Bengaluru');
    await personal.getByRole('button', { name: 'Save', exact: true }).click();

    await expect(page.getByText('99 Indiranagar, Bengaluru')).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Security' })).toHaveCount(0);
  });
});
