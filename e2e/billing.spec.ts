import { test, expect, type Page } from '@playwright/test';

const STD_PLAN_ID = '44444444-4444-4444-8444-444444444441';
const PREM_PLAN_ID = '44444444-4444-4444-8444-444444444442';

interface MockInvoice {
  id: string;
  invoice_number: string;
  subscription_id: string;
  plan_id_snapshot: string;
  plan_name_snapshot: string;
  billing_cycle: 'Monthly' | 'Annual';
  billing_profile_snapshot: null;
  billing_period_start: string;
  billing_period_end: string;
  invoice_date: string;
  due_date: string;
  employee_count_snapshot: number;
  price_per_employee: number;
  subtotal: number;
  gst_rate: number;
  gst_amount: number;
  total: number;
  invoice_status: 'Pending' | 'Paid' | 'Failed' | 'Overdue' | 'Cancelled';
  paid_at: string | null;
  pdf_s3_key: null;
  line_items: Array<{
    id: string;
    invoice_id: string;
    line_description: string;
    quantity: number;
    unit_price: number;
    amount: number;
  }>;
}

interface MockState {
  planId: string;
  cycle: 'Monthly' | 'Annual';
  subStatus: 'Active' | 'Trial' | 'Grace' | 'Expired';
  pendingPlanId: string | null;
  pendingCycle: 'Monthly' | 'Annual' | null;
  endDate: string;
  invoices: MockInvoice[];
  pdfDownloads: string[];
}

function createInitialState(withHistory = false): MockState {
  const twoDaysOut = new Date(Date.now() + 2 * 86400_000).toISOString();
  const historyInvoices: MockInvoice[] = withHistory
    ? [
        {
          id: 'inv-old-paid',
          invoice_number: 'BRL-202610-0001',
          subscription_id: 'sub-1',
          plan_id_snapshot: STD_PLAN_ID,
          plan_name_snapshot: 'Standard',
          billing_cycle: 'Monthly',
          billing_profile_snapshot: null,
          billing_period_start: '2026-10-01',
          billing_period_end: '2026-11-01',
          invoice_date: '2026-10-01T00:00:00Z',
          due_date: '2026-10-08T00:00:00Z',
          employee_count_snapshot: 5,
          price_per_employee: 100,
          subtotal: 500,
          gst_rate: 18,
          gst_amount: 90,
          total: 590,
          invoice_status: 'Paid',
          paid_at: '2026-10-02T10:00:00Z',
          pdf_s3_key: null,
          line_items: [
            {
              id: 'li-old-1',
              invoice_id: 'inv-old-paid',
              line_description: 'Standard Plan Users (Monthly)',
              quantity: 5,
              unit_price: 100,
              amount: 500,
            },
          ],
        },
        {
          id: 'inv-old-failed',
          invoice_number: 'BRL-202609-0001',
          subscription_id: 'sub-1',
          plan_id_snapshot: STD_PLAN_ID,
          plan_name_snapshot: 'Standard',
          billing_cycle: 'Monthly',
          billing_profile_snapshot: null,
          billing_period_start: '2026-09-01',
          billing_period_end: '2026-10-01',
          invoice_date: '2026-09-01T00:00:00Z',
          due_date: '2026-09-08T00:00:00Z',
          employee_count_snapshot: 5,
          price_per_employee: 100,
          subtotal: 500,
          gst_rate: 18,
          gst_amount: 90,
          total: 590,
          invoice_status: 'Failed',
          paid_at: null,
          pdf_s3_key: null,
          line_items: [
            {
              id: 'li-old-2',
              invoice_id: 'inv-old-failed',
              line_description: 'Standard Plan Users (Monthly)',
              quantity: 5,
              unit_price: 100,
              amount: 500,
            },
          ],
        },
      ]
    : [];

  return {
    planId: STD_PLAN_ID,
    cycle: 'Monthly',
    subStatus: 'Active',
    pendingPlanId: null,
    pendingCycle: null,
    endDate: twoDaysOut,
    invoices: historyInvoices,
    pdfDownloads: [],
  };
}

const PLANS = [
  {
    id: STD_PLAN_ID,
    name: 'Standard',
    tier_rank: 1,
    description: 'Essential HR operations',
    feature: ['Attendance', 'Leave Management'],
    price_per_employee_monthly: 100,
    price_per_employee_annual: 960,
    annual_discount_percent: 20,
    estimated_total_monthly: { subtotal: 500, gst_amount: 90, total: 590 },
    estimated_total_annual: { subtotal: 4800, gst_amount: 864, total: 5664 },
  },
  {
    id: PREM_PLAN_ID,
    name: 'Premium',
    tier_rank: 2,
    description: 'Complete HR + Payroll',
    feature: ['Attendance', 'Leave Management', 'Payroll'],
    price_per_employee_monthly: 200,
    price_per_employee_annual: 1920,
    annual_discount_percent: 20,
    estimated_total_monthly: { subtotal: 1000, gst_amount: 180, total: 1180 },
    estimated_total_annual: { subtotal: 9600, gst_amount: 1728, total: 11328 },
  },
];

function createPendingInvoice(
  state: MockState,
  plan: (typeof PLANS)[number],
  cycle: 'Monthly' | 'Annual',
): MockInvoice {
  for (const inv of state.invoices) {
    if (['Pending', 'Failed', 'Overdue'].includes(inv.invoice_status)) {
      inv.invoice_status = 'Cancelled';
    }
  }
  const n = state.invoices.length + 1;
  const unitPrice =
    cycle === 'Annual' ? plan.price_per_employee_annual : plan.price_per_employee_monthly;
  const subtotal = 5 * unitPrice;
  const gst = Math.round(subtotal * 18) / 100;
  const inv: MockInvoice = {
    id: `inv-${n}`,
    invoice_number: `BRL-202611-000${n}`,
    subscription_id: 'sub-1',
    plan_id_snapshot: plan.id,
    plan_name_snapshot: plan.name,
    billing_cycle: cycle,
    billing_profile_snapshot: null,
    billing_period_start: '2026-11-30',
    billing_period_end: '2026-12-30',
    invoice_date: new Date().toISOString(),
    due_date: new Date(Date.now() + 7 * 86400_000).toISOString(),
    employee_count_snapshot: 5,
    price_per_employee: unitPrice,
    subtotal,
    gst_rate: 18,
    gst_amount: gst,
    total: subtotal + gst,
    invoice_status: 'Pending',
    paid_at: null,
    pdf_s3_key: null,
    line_items: [
      {
        id: `li-${n}`,
        invoice_id: `inv-${n}`,
        line_description: `${plan.name} Plan Users (${cycle})`,
        quantity: 5,
        unit_price: unitPrice,
        amount: subtotal,
      },
    ],
  };
  state.invoices.unshift(inv);
  return inv;
}

function buildPreview(
  kind: 'change' | 'renewal',
  applied: 'immediate' | 'next_cycle',
  plan: (typeof PLANS)[number],
  cycle: 'Monthly' | 'Annual',
) {
  const unitPrice =
    cycle === 'Annual' ? plan.price_per_employee_annual : plan.price_per_employee_monthly;
  const subtotal = 5 * unitPrice;
  const gst = Math.round(subtotal * 18) / 100;
  return {
    kind,
    applied,
    plan: { id: plan.id, name: plan.name },
    billing_cycle: cycle,
    period_start: '2026-11-30',
    period_end: '2026-12-30',
    employee_count: 5,
    price_per_employee: unitPrice,
    subtotal,
    gst_rate: 18,
    gst_amount: gst,
    total: subtotal + gst,
    proration_amount: 0,
    amount_due_now: applied === 'immediate' ? subtotal + gst : 0,
    existing_invoice_id: null,
  };
}

/** Marks the invoice paid and moves the subscription onto its plan. */
function markInvoicePaid(state: MockState, inv: MockInvoice) {
  inv.invoice_status = 'Paid';
  inv.paid_at = new Date().toISOString();
  state.planId = inv.plan_id_snapshot;
  state.cycle = inv.billing_cycle;
  state.subStatus = 'Active';
  state.endDate = new Date(Date.now() + 30 * 86400_000).toISOString();
}

async function setupAuthenticatedApp(page: Page, state: MockState) {
  const authCookieValue = encodeURIComponent(
    JSON.stringify({
      data: {
        access_token: 'e2e-access-token',
        defaultAppId: 'app-admin',
        availableApps: [{ id: 'app-admin', name: 'ADMIN', priority: 1 }],
        user: {
          id: 'user-1',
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

  // Fake Razorpay checkout SDK: the popup "pays" at once and calls the handler.
  await page.route('https://checkout.razorpay.com/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/javascript',
      body: `window.Razorpay = function (opts) {
        this.open = function () {
          setTimeout(function () {
            opts.handler({
              razorpay_payment_id: 'pay_e2e_123',
              razorpay_order_id: opts.order_id,
              razorpay_signature: 'sig_e2e_123',
            });
          }, 0);
        };
      };`,
    }),
  );

  await page.route('https://rzp.io/**', async (route) => {
    const reqUrl = new URL(route.request().url());
    const invId = reqUrl.searchParams.get('inv') ?? 'inv-1';
    const referer = route.request().headers()['referer'];
    const appOrigin = referer ? new URL(referer).origin : 'http://localhost:4173';
    const callbackUrl = `${appOrigin}/billing/invoice?razorpay_payment_id=pay_e2e_123&razorpay_payment_link_id=plink_${invId}&razorpay_payment_link_reference_id=pay_ref_${invId}&razorpay_payment_link_status=paid&razorpay_signature=sig_e2e_123`;
    await route.fulfill({
      status: 200,
      contentType: 'text/html',
      body: `<script>window.location.replace(${JSON.stringify(callbackUrl)});</script>`,
    });
  });

  await page.route('**/api/v1/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname.replace(/^\/api\/v1/, '');

    const json = (data: unknown, status = 200) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify(
          status >= 400 ? data : { success: true, data, timestamp: new Date().toISOString() },
        ),
      });

    if (path === '/auth/apps') {
      return json([{ id: 'app-admin', name: 'ADMIN', priority: 1 }]);
    }
    if (path === '/menu/permissions') {
      return json([
        { module_code: 'BILLING_PLAN', action_code: 'view' },
        { module_code: 'BILLING_INVOICE', action_code: 'view' },
      ]);
    }
    if (path === '/menu') {
      return json([
        {
          label: 'Billing',
          icon: 'CreditCard',
          path: '/billing',
          children: [
            { label: 'Plan', path: '/billing/plan' },
            { label: 'Invoice', path: '/billing/invoice' },
          ],
        },
      ]);
    }
    if (path === '/org-setup/status') {
      return json({ completionPercentage: 100 });
    }
    if (path.startsWith('/notifications')) {
      return json({ items: [], unreadCount: 0, total: 0 });
    }

    if (path === '/billing/overview') {
      const plan = PLANS.find((p) => p.id === state.planId) ?? PLANS[0];
      const pendingPlan = state.pendingPlanId
        ? (PLANS.find((p) => p.id === state.pendingPlanId) ?? null)
        : null;
      const openInv = state.invoices.find((i) => ['Pending', 'Overdue'].includes(i.invoice_status));
      const daysRemaining = Math.ceil((new Date(state.endDate).getTime() - Date.now()) / 86400_000);
      const unitPrice =
        state.cycle === 'Annual' ? plan.price_per_employee_annual : plan.price_per_employee_monthly;
      const subtotal = 5 * unitPrice;
      const gstAmount = Math.round(subtotal * 18) / 100;

      return json({
        subscription: {
          id: 'sub-1',
          plan: { id: plan.id, name: plan.name, tier_rank: plan.tier_rank },
          billing_cycle: state.cycle,
          sub_status: state.subStatus,
          is_trial: state.subStatus === 'Trial',
          start_date: '2026-11-01T00:00:00Z',
          end_date: state.endDate,
          next_renewal_date: state.endDate,
          pending_plan_id: state.pendingPlanId,
          pending_billing_cycle: state.pendingCycle,
          renewal_cta: openInv
            ? 'Pay Invoice'
            : state.subStatus === 'Expired' || daysRemaining <= 3
              ? 'Renew Subscription'
              : null,
        },
        pending_change: state.pendingPlanId
          ? {
              plan: pendingPlan
                ? {
                    id: pendingPlan.id,
                    name: pendingPlan.name,
                    tier_rank: pendingPlan.tier_rank,
                  }
                : null,
              billing_cycle: state.pendingCycle,
              direction: 'tier_downgrade',
              effective_on: state.endDate,
            }
          : null,
        pending_invoice: openInv
          ? {
              id: openInv.id,
              invoice_number: openInv.invoice_number,
              plan_name: openInv.plan_name_snapshot,
              billing_cycle: openInv.billing_cycle,
              total: openInv.total,
              due_date: openInv.due_date,
              invoice_status: openInv.invoice_status,
            }
          : null,
        trial: { is_trial: false, days_remaining: null, banner_level: null },
        expiry: {
          days_remaining: daysRemaining,
          is_expiring_soon: daysRemaining <= 3,
        },
        employee_billing: {
          active_employees: 5,
          last_snapshot_count: 5,
          price_per_employee: unitPrice,
          subtotal,
          gst_rate: 18,
          gst_amount: gstAmount,
          estimated_total: subtotal + gstAmount,
        },
        timeline: [],
        open_invoice_id: openInv?.id ?? null,
      });
    }

    if (path === '/billing/plans') {
      const requestedCycle = (url.searchParams.get('cycle') ?? 'Monthly') as 'Monthly' | 'Annual';
      const activePlan = PLANS.find((p) => p.id === state.planId)!;

      return json({
        cycle: requestedCycle,
        plans: PLANS.map((p) => {
          const isCurrent = activePlan.id === p.id;
          const isCurrentCycle = isCurrent && state.cycle === requestedCycle;
          const isPending =
            state.pendingPlanId === p.id && (state.pendingCycle ?? state.cycle) === requestedCycle;

          let cta = 'Choose Plan';
          if (state.subStatus === 'Expired') {
            if (isCurrent && isCurrentCycle) cta = 'Renew Plan';
            else if (p.tier_rank > activePlan.tier_rank) cta = 'Upgrade Now';
          } else {
            if (isPending) cta = 'Scheduled';
            else if (isCurrent && isCurrentCycle) cta = 'Current Plan';
            else if (isCurrent && !isCurrentCycle)
              cta = requestedCycle === 'Annual' ? 'Switch to Annual' : 'Switch to Monthly';
            else if (p.tier_rank > activePlan.tier_rank) cta = 'Upgrade Now';
            else if (p.tier_rank < activePlan.tier_rank) cta = 'Downgrade Next Cycle';
          }

          return {
            ...p,
            is_current: isCurrent,
            is_current_cycle: isCurrentCycle,
            is_pending: isPending,
            cta,
          };
        }),
      });
    }

    if (path === '/billing/profile') {
      return json({
        id: 'bp-1',
        legal_business_name: 'Acme Pvt Ltd',
        billing_email: 'admin@acme.com',
      });
    }

    if (path === '/billing/subscriptions/change-plan/preview' && req.method() === 'POST') {
      const body = JSON.parse(req.postData() ?? '{}');
      const targetPlan = PLANS.find((p) => p.id === body.plan_id)!;
      const currentPlan = PLANS.find((p) => p.id === state.planId)!;
      const immediate =
        state.subStatus === 'Expired' || targetPlan.tier_rank > currentPlan.tier_rank;
      return json(
        buildPreview(
          'change',
          immediate ? 'immediate' : 'next_cycle',
          targetPlan,
          body.billing_cycle,
        ),
      );
    }

    if (path === '/billing/subscriptions/renew/preview') {
      const plan = PLANS.find((p) => p.id === (state.pendingPlanId ?? state.planId))!;
      return json(buildPreview('renewal', 'immediate', plan, state.pendingCycle ?? state.cycle));
    }

    if (path === '/billing/subscriptions/renew' && req.method() === 'POST') {
      const plan = PLANS.find((p) => p.id === (state.pendingPlanId ?? state.planId))!;
      const inv = createPendingInvoice(state, plan, state.pendingCycle ?? state.cycle);
      return json({
        subscription: { id: 'sub-1' },
        invoice: inv,
        reused: false,
        period_start: inv.billing_period_start,
        period_end: inv.billing_period_end,
      });
    }

    if (path === '/billing/payments/initiate' && req.method() === 'POST') {
      const body = JSON.parse(req.postData() ?? '{}');
      const inv = state.invoices.find((i) => i.id === body.invoice_id)!;
      return json({
        payment_id: `pay_ref_${inv.id}`,
        razorpay_order_id: `order_${inv.id}`,
        razorpay_key_id: 'rzp_test_e2e',
        amount: Math.round(inv.total * 100),
        currency: 'INR',
        invoice_number: inv.invoice_number,
      });
    }

    if (path === '/billing/payments/verify' && req.method() === 'POST') {
      const body = JSON.parse(req.postData() ?? '{}');
      const invId = String(body.razorpay_order_id).replace('order_', '');
      const inv = state.invoices.find((i) => i.id === invId)!;
      markInvoicePaid(state, inv);
      return json({ status: 'Success', invoice: inv, next_renewal_date: state.endDate });
    }

    if (path === '/billing/subscriptions/change-plan' && req.method() === 'POST') {
      const body = JSON.parse(req.postData() ?? '{}');
      const targetPlan = PLANS.find((p) => p.id === body.plan_id)!;
      const currentPlan = PLANS.find((p) => p.id === state.planId)!;

      const isImmediate =
        state.subStatus === 'Expired' ||
        targetPlan.tier_rank > currentPlan.tier_rank ||
        (targetPlan.id === currentPlan.id &&
          body.billing_cycle === 'Annual' &&
          state.cycle === 'Monthly');

      if (!isImmediate) {
        state.pendingPlanId = targetPlan.id;
        state.pendingCycle = body.billing_cycle;
        return json({
          subscription: { id: 'sub-1', pending_plan_id: targetPlan.id },
          invoice: null,
          applied: 'next_cycle',
        });
      }

      const newInv = createPendingInvoice(state, targetPlan, body.billing_cycle);
      return json({
        subscription: { id: 'sub-1', plan_id: state.planId },
        invoice: newInv,
        applied: 'immediate',
      });
    }

    if (path === '/billing/subscriptions/cancel-pending-change' && req.method() === 'POST') {
      state.pendingPlanId = null;
      state.pendingCycle = null;
      return json({ id: 'sub-1', pending_plan_id: null, pending_billing_cycle: null });
    }

    if (path === '/billing/invoices/current') {
      const openInv = state.invoices.find((i) => ['Pending', 'Overdue'].includes(i.invoice_status));
      if (!openInv) {
        return json({ statusCode: 404, message: 'No open invoice' }, 404);
      }
      return json(openInv);
    }

    if (path === '/billing/invoices') {
      const statusFilter = url.searchParams.get('invoice_status');
      const filtered = statusFilter
        ? state.invoices.filter((i) => i.invoice_status === statusFilter)
        : state.invoices;
      return json({ data: filtered, total: filtered.length, page: 1, limit: 10 });
    }

    const pdfMatch = path.match(/^\/billing\/invoices\/([^/]+)\/pdf$/);
    if (pdfMatch) {
      state.pdfDownloads.push(pdfMatch[1]);
      return json({ url: `https://example.com/${pdfMatch[1]}.pdf`, expires_in_seconds: 900 });
    }

    const invMatch = path.match(/^\/billing\/invoices\/([^/]+)$/);
    if (invMatch) {
      const inv = state.invoices.find((i) => i.id === invMatch[1]);
      if (!inv) return json({ statusCode: 404, message: 'Invoice not found' }, 404);
      return json(inv);
    }

    if (path === '/billing/payments/link' && req.method() === 'POST') {
      const body = JSON.parse(req.postData() ?? '{}');
      const inv = state.invoices.find((i) => i.id === body.invoice_id)!;
      return json({
        payment_id: `pay_ref_${inv.id}`,
        payment_link_id: `plink_${inv.id}`,
        short_url: `https://rzp.io/i/e2e?inv=${inv.id}`,
        amount: Math.round(inv.total * 100),
        currency: 'INR',
        invoice_number: inv.invoice_number,
        status: 'created',
      });
    }

    if (path === '/billing/payments/verify-link' && req.method() === 'POST') {
      const body = JSON.parse(req.postData() ?? '{}');
      const invId = String(body.razorpay_payment_link_id).replace('plink_', '');
      const inv = state.invoices.find((i) => i.id === invId)!;
      markInvoicePaid(state, inv);
      return json({
        status: 'Success',
        invoice: inv,
        next_renewal_date: state.endDate,
      });
    }

    return json({});
  });
}

test.describe('Billing & Plan Flows (Playwright E2E)', () => {
  test('Plan page has no Cancel Subscription or Send Invoice, and upgrade -> confirm sheet -> checkout activates plan', async ({
    page,
  }) => {
    const state = createInitialState();
    await setupAuthenticatedApp(page, state);

    await page.goto('/billing/plan');

    // Expiry warning banner visible (<= 3d), no auto-renew copy, no Cancel Subscription, no Send Invoice
    await expect(page.getByTestId('expiry-warning-banner')).toBeVisible();
    await expect(page.getByText('Ends on', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Plans', exact: true })).toBeVisible();
    await expect(page.getByText(/auto-renew/i)).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Cancel Subscription/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Send Invoice/i })).toHaveCount(0);

    // The Billing menu has Plan and Invoice only — no Payment History page
    const billingPages = page.getByRole('navigation', { name: 'Billing' });
    await expect(billingPages.getByText('Plan', { exact: true })).toBeVisible();
    await expect(billingPages.getByText('Invoice', { exact: true })).toBeVisible();
    await expect(billingPages.getByText('Payment History', { exact: true })).toHaveCount(0);

    // Upgrade Standard -> Premium opens the confirm sheet with the server's amounts
    await page.getByRole('button', { name: 'Upgrade', exact: true }).click();
    const sheet = page.getByTestId('plan-change-sheet');
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole('heading', { name: 'Upgrade to Premium' })).toBeVisible();

    // Pay -> Razorpay checkout (stubbed) -> verify -> success receipt
    await sheet.getByRole('button', { name: /^Pay / }).click();
    await expect(page.getByRole('heading', { name: 'Payment successful' })).toBeVisible();
    expect(state.invoices[0]).toMatchObject({ id: 'inv-1', invoice_status: 'Paid' });
    await page.getByRole('button', { name: 'Done', exact: true }).click();

    await expect(page).toHaveURL(/\/billing\/plan$/);
    expect(state.planId).toBe(PREM_PLAN_ID);
    await expect(page.getByRole('button', { name: 'Current plan', exact: true })).toBeVisible();
  });

  test('downgrade plan -> scheduled banner -> cancel pending change', async ({ page }) => {
    const state = createInitialState();
    state.planId = PREM_PLAN_ID;
    state.endDate = new Date(Date.now() + 20 * 86400_000).toISOString();
    await setupAuthenticatedApp(page, state);

    await page.goto('/billing/plan');
    await page.getByRole('button', { name: 'Downgrade next cycle', exact: true }).click();

    await expect(page.getByRole('heading', { name: 'Schedule plan change?' })).toBeVisible();
    await page.getByRole('button', { name: 'Schedule change', exact: true }).click();

    await expect(page.getByTestId('pending-change-banner')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Scheduled', exact: true })).toBeDisabled();

    await page.getByRole('button', { name: /Cancel pending plan change/i }).click();
    await expect(page.getByTestId('pending-change-banner')).toBeHidden();
    await expect(
      page.getByRole('button', { name: 'Downgrade next cycle', exact: true }),
    ).toBeEnabled();
  });

  test('expired plan shows read-only banner across app, and unified Invoice page lists paid/failed/pending with modal download & pay', async ({
    page,
  }) => {
    const state = createInitialState(true);
    state.subStatus = 'Expired';
    state.endDate = new Date(Date.now() - 86400_000).toISOString();
    await setupAuthenticatedApp(page, state);

    // Legacy /billing/payments route redirects cleanly to /billing/invoice
    await page.goto('/billing/payments');
    await expect(page).toHaveURL(/\/billing\/invoice$/);

    // Global read-only expired banner visible
    await expect(page.getByTestId('global-expired-banner')).toBeVisible();

    // Unified Invoice page lists older Paid & Failed invoices right away
    await expect(page.getByTestId('invoice-history-section')).toBeVisible();
    await expect(page.getByTestId('invoice-row-BRL-202610-0001')).toBeVisible();
    await expect(page.getByTestId('invoice-row-BRL-202609-0001')).toBeVisible();

    // Filter by Paid, click Paid invoice row -> modal opens with Download Pdf and NO Pay Now
    await page.getByRole('button', { name: 'Paid', exact: true }).click();
    await page.getByTestId('invoice-row-BRL-202610-0001').click();
    const modal = page.getByTestId('invoice-detail-modal');
    await expect(modal).toBeVisible();
    await expect(modal).toContainText('BRL-202610-0001');
    await expect(modal.getByRole('button', { name: 'Pay Now', exact: true })).toHaveCount(0);

    await modal.getByRole('button', { name: 'Download PDF', exact: true }).click();
    await expect.poll(() => state.pdfDownloads.includes('inv-old-paid')).toBe(true);

    // Go to Plan page -> Renew plan -> confirm sheet -> checkout unlocks the app
    await page.goto('/billing/plan');
    await page.getByRole('main').getByRole('button', { name: 'Renew plan', exact: true }).click();
    const sheet = page.getByTestId('plan-change-sheet');
    await expect(sheet.getByRole('heading', { name: 'Renew Standard' })).toBeVisible();
    await sheet.getByRole('button', { name: /^Pay / }).click();
    await expect(page.getByRole('heading', { name: 'Payment successful' })).toBeVisible();
    expect(state.subStatus).toBe('Active');
  });
});
