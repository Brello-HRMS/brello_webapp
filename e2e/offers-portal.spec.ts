import { test, expect } from '@playwright/test';

import { jsonResponse, setupMockApp } from './helpers/mockBootstrap';

test.describe('Offer Approvals & Public Candidate Portal E2E', () => {
  test('admin filters pending offer approvals, approves one, and rejects another', async ({
    page,
  }) => {
    let pending = [
      {
        step: { id: 'step-1', step_order: 1, role_name: 'HR Director' },
        offer: {
          id: 'offer-1',
          offer_number: 'OFR-2026-001',
          position: 'Staff Engineer',
          ctc_annual: 3600000,
          candidate: { first_name: 'Priya', last_name: 'Nair' },
        },
      },
      {
        step: { id: 'step-2', step_order: 1, role_name: 'Finance Head' },
        offer: {
          id: 'offer-2',
          offer_number: 'OFR-2026-002',
          position: 'Product Designer',
          ctc_annual: 2400000,
          candidate: { first_name: 'Rohan', last_name: 'Kapoor' },
        },
      },
    ];
    let lastRejectComment: string | null = null;

    await setupMockApp(page, {
      role: 'ADMIN',
      handleRoute: ({ path, method, req, json }) => {
        if (path === '/offer-management/offers/approvals/pending' && method === 'GET') {
          return json(pending).then(() => true);
        }

        const approveMatch = path.match(/^\/offer-management\/offers\/([^/]+)\/approval\/approve$/);
        if (approveMatch && method === 'POST') {
          pending = pending.filter((item) => item.offer.id !== approveMatch[1]);
          return json({ approved: true }).then(() => true);
        }

        const rejectMatch = path.match(/^\/offer-management\/offers\/([^/]+)\/approval\/reject$/);
        if (rejectMatch && method === 'POST') {
          const body = req.postDataJSON() as { comment: string };
          lastRejectComment = body.comment;
          pending = pending.filter((item) => item.offer.id !== rejectMatch[1]);
          return json({ rejected: true }).then(() => true);
        }

        return false;
      },
    });

    await page.goto('/offer-management/approvals');

    await expect(page.getByText('Priya Nair')).toBeVisible();
    await expect(page.getByText('Rohan Kapoor')).toBeVisible();

    await page.getByPlaceholder('Search by offer number or candidate...').fill('Priya');
    await expect(page.getByText('Priya Nair')).toBeVisible();
    await expect(page.getByText('Rohan Kapoor')).toHaveCount(0);

    await page.getByRole('button', { name: 'Approve' }).click();
    await expect(page.getByText('Priya Nair')).toHaveCount(0);

    await page.getByPlaceholder('Search by offer number or candidate...').fill('');
    await expect(page.getByText('Rohan Kapoor')).toBeVisible();

    await page.getByRole('button', { name: 'Reject' }).click();
    await expect(page.getByRole('heading', { name: 'Reject offer' })).toBeVisible();
    await page
      .getByPlaceholder('e.g. Compensation exceeds budget approval...')
      .fill('Over budget for Q4');
    await page.getByRole('button', { name: 'Confirm reject', exact: true }).click();

    expect(lastRejectComment).toBe('Over budget for Q4');
    await expect(page.getByText('Nothing to approve')).toBeVisible();
  });

  test('candidate views offer portal and accepts an offer', async ({ page }) => {
    let acceptedToken: string | null = null;

    await page.route('**/api/v1/**', async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const path = url.pathname.replace(/^\/api\/v1/, '');

      if (path === '/offer-portal/tok-accept' && req.method() === 'GET') {
        return jsonResponse(route, {
          offer: {
            id: 'offer-10',
            offer_number: 'OFR-2026-010',
            position: 'Platform Architect',
            employment_type: 'FULL_TIME',
            work_mode: 'HYBRID',
            work_location: 'Bengaluru',
            ctc_annual: 4200000,
            salary_components: [],
            offer_status: 'SENT',
            expires_at: '2026-12-31T00:00:00.000Z',
          },
          version: { id: 'ver-1', pdf_url: null, accepted_pdf_url: null },
          candidate: {
            first_name: 'Meera',
            last_name: 'Iyer',
            onboarding_documents: [],
          },
          policies: [],
          settings: {
            allow_download: false,
            enable_request_changes: true,
            required_onboarding_documents: [],
          },
        });
      }

      if (path === '/offer-portal/accept' && req.method() === 'POST') {
        const body = req.postDataJSON() as { access_token: string };
        acceptedToken = body.access_token;
        return jsonResponse(route, { accepted_pdf_url: null });
      }

      return jsonResponse(route, {});
    });

    await page.goto('/offer/portal/tok-accept');

    await expect(page.getByText(/Dear\s+Meera Iyer/i)).toBeVisible();
    await expect(page.getByText('Platform Architect').first()).toBeVisible();

    await page.getByRole('button', { name: 'Accept offer', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Accept this offer?' })).toBeVisible();
    await page.getByRole('button', { name: 'Yes, accept offer' }).click();

    await expect(page.getByText(/You’ve accepted the offer/i)).toBeVisible();
    expect(acceptedToken).toBe('tok-accept');
  });

  test('candidate submits change request on public offer portal', async ({ page }) => {
    let requestPayload: { expected_salary?: number; comments?: string } | null = null;

    await page.route('**/api/v1/**', async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const path = url.pathname.replace(/^\/api\/v1/, '');

      if (path === '/offer-portal/tok-negotiate' && req.method() === 'GET') {
        return jsonResponse(route, {
          offer: {
            id: 'offer-11',
            offer_number: 'OFR-2026-011',
            position: 'Backend Lead',
            employment_type: 'FULL_TIME',
            ctc_annual: 3000000,
            salary_components: [],
            offer_status: 'SENT',
          },
          version: { id: 'ver-1', pdf_url: null, accepted_pdf_url: null },
          candidate: { first_name: 'Karan', last_name: 'Sen', onboarding_documents: [] },
          policies: [],
          settings: { allow_download: false, enable_request_changes: true },
        });
      }

      if (path === '/offer-portal/request-changes' && req.method() === 'POST') {
        requestPayload = req.postDataJSON() as { expected_salary?: number; comments?: string };
        return jsonResponse(route, { submitted: true });
      }

      return jsonResponse(route, {});
    });

    await page.goto('/offer/portal/tok-negotiate');

    await page.getByRole('button', { name: 'Request changes', exact: true }).click();
    await page.getByPlaceholder('e.g. 900000').fill('3400000');
    await page
      .getByPlaceholder('e.g. a later joining date, or a different salary')
      .fill('Requesting alignment with base band');
    await page.getByRole('button', { name: 'Send request', exact: true }).click();

    await expect(page.getByText(/Your request has been sent/i)).toBeVisible();
    expect(requestPayload).toMatchObject({
      expected_salary: 3400000,
      comments: 'Requesting alignment with base band',
    });
  });
});
