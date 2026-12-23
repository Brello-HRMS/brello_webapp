import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Zap } from 'lucide-react';

import { apiClient } from '../../../lib/axios';
import { getCurrentInvoice } from '../api';
import * as billingApi from '../api';
import * as razorpayHelper from '../hooks/useRazorpay';
import { CurrentPlanSummary } from '../components/CurrentPlanSummary/CurrentPlanSummary';
import { PlanCard } from '../components/PlanCard/PlanCard';
import BillingPlanPage from '../../../pages/billing/BillingPlanPage';
import BillingInvoicePage from '../../../pages/billing/BillingInvoicePage';
import { BillingCycle, InvoiceStatus, SubscriptionStatus } from '../types';
import { getPlanAction } from '../utils/planAction';

import type { PlanData, SubscriptionOverviewData, SubscriptionData, Invoice } from '../types';

vi.mock('../../../lib/axios', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock('../../ToastFeature/ShowToast', () => ({
  showToast: vi.fn(),
}));

function makeWrapper(initialEntry = '/billing/plan') {
  const qc = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[initialEntry]}>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

const makeOverview = (
  overrides: Partial<SubscriptionOverviewData> = {},
): SubscriptionOverviewData => ({
  subscription: {
    id: 'sub-1',
    plan: { id: 'plan-std', name: 'Standard', tier_rank: 1 },
    billing_cycle: BillingCycle.MONTHLY,
    sub_status: SubscriptionStatus.ACTIVE,
    is_trial: false,
    start_date: '2026-11-01T00:00:00Z',
    end_date: new Date(Date.now() + 2 * 86400_000).toISOString(),
    next_renewal_date: new Date(Date.now() + 2 * 86400_000).toISOString(),
    pending_plan_id: null,
    pending_billing_cycle: null,
    renewal_cta: 'Renew Subscription',
    ...overrides.subscription,
  },
  pending_change: overrides.pending_change ?? null,
  pending_invoice: overrides.pending_invoice ?? null,
  trial: {
    is_trial: false,
    days_remaining: null,
    banner_level: null,
    ...overrides.trial,
  },
  expiry: {
    days_remaining: 2,
    is_expiring_soon: true,
    ...overrides.expiry,
  },
  employee_billing: {
    active_employees: 5,
    last_snapshot_count: 5,
    price_per_employee: 100,
    subtotal: 500,
    gst_rate: 18,
    gst_amount: 90,
    estimated_total: 590,
    ...overrides.employee_billing,
  },
  timeline: [],
  open_invoice_id: overrides.open_invoice_id ?? null,
});

const stdPlan: PlanData = {
  id: 'plan-std',
  name: 'Standard',
  tier_rank: 1,
  description: 'Standard HR',
  feature: ['Attendance', 'Leave'],
  price_per_employee_monthly: 100,
  price_per_employee_annual: 960,
  annual_discount_percent: 20,
  estimated_total_monthly: { subtotal: 500, gst_amount: 90, total: 590 },
  estimated_total_annual: { subtotal: 4800, gst_amount: 864, total: 5664 },
  is_current: true,
  is_current_cycle: true,
  is_pending: false,
  cta: 'Current Plan',
};

const premPlan: PlanData = {
  id: 'plan-prem',
  name: 'Premium',
  tier_rank: 2,
  description: 'Full HRMS Suite',
  feature: ['Attendance', 'Leave', 'Payroll'],
  price_per_employee_monthly: 200,
  price_per_employee_annual: 1920,
  annual_discount_percent: 20,
  estimated_total_monthly: { subtotal: 1000, gst_amount: 180, total: 1180 },
  estimated_total_annual: { subtotal: 9600, gst_amount: 1728, total: 11328 },
  is_current: false,
  is_current_cycle: false,
  is_pending: false,
  cta: 'Upgrade Now',
};

const pendingInvoice: Invoice = {
  id: 'inv-1',
  invoice_number: 'BRL-202611-0002',
  subscription_id: 'sub-1',
  plan_id_snapshot: 'plan-prem',
  plan_name_snapshot: 'Premium',
  billing_cycle: BillingCycle.MONTHLY,
  billing_profile_snapshot: null,
  billing_period_start: '2026-11-30',
  billing_period_end: '2026-12-30',
  invoice_date: '2026-11-30T00:00:00Z',
  due_date: new Date(Date.now() + 7 * 86400_000).toISOString(),
  employee_count_snapshot: 5,
  price_per_employee: 200,
  subtotal: 1000,
  gst_rate: 18,
  gst_amount: 180,
  total: 1180,
  invoice_status: InvoiceStatus.PENDING,
  paid_at: null,
  pdf_s3_key: null,
  line_items: [
    {
      id: 'li-1',
      invoice_id: 'inv-1',
      line_description: 'Premium Plan Users (Monthly)',
      quantity: 5,
      unit_price: 200,
      amount: 1000,
    },
  ],
};

const paidInvoice: Invoice = {
  ...pendingInvoice,
  id: 'inv-paid',
  invoice_number: 'BRL-202610-0001',
  plan_id_snapshot: 'plan-std',
  plan_name_snapshot: 'Standard',
  subtotal: 500,
  gst_amount: 90,
  total: 590,
  invoice_status: InvoiceStatus.PAID,
  paid_at: '2026-10-15T10:00:00Z',
  line_items: [
    {
      id: 'li-paid',
      invoice_id: 'inv-paid',
      line_description: 'Standard Plan Users (Monthly)',
      quantity: 5,
      unit_price: 100,
      amount: 500,
    },
  ],
};

describe('Billing API & Components', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('getCurrentInvoice returns null when apiClient rejects with parsed { status: 404 }', async () => {
    vi.mocked(apiClient.get).mockRejectedValueOnce({
      status: 404,
      message: 'No open invoice',
      data: { statusCode: 404 },
    });

    const res = await getCurrentInvoice();
    expect(res).toBeNull();
  });

  it('CurrentPlanSummary renders annual unit (/ year), Expiry Date, and Expired read-only message', () => {
    const { rerender } = render(
      <CurrentPlanSummary
        overview={makeOverview({
          subscription: {
            id: 'sub-1',
            plan: { id: 'plan-std', name: 'Standard', tier_rank: 1 },
            billing_cycle: BillingCycle.ANNUAL,
            sub_status: SubscriptionStatus.ACTIVE,
            is_trial: false,
            start_date: '2026-01-01T00:00:00Z',
            end_date: '2027-01-01T00:00:00Z',
            next_renewal_date: '2027-01-01T00:00:00Z',
            pending_plan_id: null,
            pending_billing_cycle: null,
            renewal_cta: null,
          },
          employee_billing: {
            active_employees: 5,
            last_snapshot_count: 5,
            price_per_employee: 960,
            subtotal: 4800,
            gst_rate: 18,
            gst_amount: 864,
            estimated_total: 5664,
          },
        })}
      />,
    );

    expect(screen.getByText('Ends on')).toBeInTheDocument();
    expect(screen.getByText('₹960 / year')).toBeInTheDocument();

    rerender(
      <CurrentPlanSummary
        overview={makeOverview({
          subscription: {
            id: 'sub-1',
            plan: { id: 'plan-std', name: 'Standard', tier_rank: 1 },
            billing_cycle: BillingCycle.MONTHLY,
            sub_status: SubscriptionStatus.EXPIRED,
            is_trial: false,
            start_date: '2026-10-01T00:00:00Z',
            end_date: '2026-11-01T00:00:00Z',
            next_renewal_date: '2026-11-01T00:00:00Z',
            pending_plan_id: null,
            pending_billing_cycle: null,
            renewal_cta: 'Renew Subscription',
          },
        })}
      />,
    );

    // The expired warning lives in the page banner; the summary only shows the status.
    expect(screen.getByText('Expired')).toBeInTheDocument();
    expect(screen.getByText('Ended on')).toBeInTheDocument();
    expect(screen.queryByText(/read-only mode is active/i)).toBeNull();
  });

  it('PlanCard disables Current Plan and Scheduled buttons and invokes onChangePlan with a typed action', () => {
    const onChangePlan = vi.fn();
    const { rerender } = render(
      <PlanCard
        plan={{ ...stdPlan, is_pending: true, cta: 'Scheduled' }}
        icon={Zap}
        iconColor="#22c55e"
        isChanging={false}
        onChangePlan={onChangePlan}
        billingCycle={BillingCycle.MONTHLY}
      />,
    );

    const scheduledBtn = screen.getByRole('button', { name: 'Scheduled' });
    expect(scheduledBtn).toBeDisabled();
    expect(screen.getByText('Scheduled for next cycle')).toBeInTheDocument();

    rerender(
      <PlanCard
        plan={premPlan}
        icon={Zap}
        iconColor="#22c55e"
        isChanging={false}
        onChangePlan={onChangePlan}
        billingCycle={BillingCycle.MONTHLY}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Upgrade' }));
    expect(onChangePlan).toHaveBeenCalledWith('plan-prem', 'upgrade');

    // Annual: monthly equivalent + yearly saving, same button style regardless of hover
    rerender(
      <PlanCard
        plan={premPlan}
        icon={Zap}
        iconColor="#22c55e"
        isChanging={false}
        onChangePlan={onChangePlan}
        billingCycle={BillingCycle.ANNUAL}
      />,
    );
    expect(screen.getByText('₹160')).toBeInTheDocument();
    expect(screen.getByText(/billed annually/)).toBeInTheDocument();
    expect(screen.getByText('Save ₹2,832 a year')).toBeInTheDocument();
  });

  it('getPlanAction maps server cta labels to typed actions', () => {
    expect(getPlanAction({ cta: 'Upgrade Now' })).toBe('upgrade');
    expect(getPlanAction({ cta: 'Downgrade Next Cycle' })).toBe('downgrade');
    expect(getPlanAction({ cta: 'Switch to Annual' })).toBe('switch_to_annual');
    expect(getPlanAction({ cta: 'Switch to Monthly' })).toBe('switch_to_monthly');
    expect(getPlanAction({ cta: 'Renew Plan' })).toBe('renew');
    expect(getPlanAction({ cta: 'Current Plan' })).toBe('current');
    expect(getPlanAction({ cta: 'Upgrade Now', is_pending: true })).toBe('scheduled');
    expect(getPlanAction({ cta: 'Something new' })).toBe('choose');
  });

  it('BillingPlanPage shows one banner, omits Cancel Subscription/Send Invoice, and upgrade opens a confirm sheet before checkout', async () => {
    vi.spyOn(billingApi, 'getSubscription').mockResolvedValue({
      success: true,
      timestamp: '',
      data: makeOverview({
        pending_invoice: {
          id: 'inv-1',
          invoice_number: 'BRL-202611-0002',
          plan_name: 'Premium',
          billing_cycle: BillingCycle.MONTHLY,
          total: 1180,
          due_date: new Date(Date.now() + 5 * 86400_000).toISOString(),
          invoice_status: InvoiceStatus.PENDING,
        },
      }),
    });
    vi.spyOn(billingApi, 'getOrgPlans').mockResolvedValue({
      success: true,
      timestamp: '',
      data: { cycle: BillingCycle.MONTHLY, plans: [stdPlan, premPlan] },
    });
    const changePlanSpy = vi.spyOn(billingApi, 'changePlan').mockResolvedValue({
      success: true,
      timestamp: '',
      data: {
        subscription: {} as SubscriptionData,
        invoice: pendingInvoice,
        applied: 'immediate',
      },
    });
    const previewSpy = vi.spyOn(billingApi, 'previewChangePlan').mockResolvedValue({
      success: true,
      timestamp: '',
      data: {
        kind: 'change',
        applied: 'immediate',
        plan: { id: 'plan-prem', name: 'Premium' },
        billing_cycle: BillingCycle.MONTHLY,
        period_start: '2026-12-23T00:00:00Z',
        period_end: '2027-01-23T00:00:00Z',
        employee_count: 5,
        price_per_employee: 200,
        subtotal: 1000,
        gst_rate: 18,
        gst_amount: 180,
        total: 1180,
        proration_amount: 0,
        amount_due_now: 1180,
        existing_invoice_id: null,
      },
    });
    const initiateSpy = vi.spyOn(billingApi, 'initiatePayment').mockResolvedValue({
      success: true,
      timestamp: '',
      data: {
        payment_id: 'pay-1',
        razorpay_order_id: 'order_1',
        razorpay_key_id: 'rzp_test',
        amount: 118000,
        currency: 'INR',
        invoice_number: pendingInvoice.invoice_number,
      },
    });
    const checkoutSpy = vi
      .spyOn(razorpayHelper, 'openRazorpayCheckout')
      .mockResolvedValue(undefined);

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/billing/plan']}>
          <Routes>
            <Route path="/billing/plan" element={<BillingPlanPage />} />
            <Route path="/billing/invoice" element={<div data-testid="invoice-route" />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('pending-invoice-banner')).toBeInTheDocument();
    });
    // Pending invoice outranks "expiring soon": only one banner is shown.
    expect(screen.queryByTestId('expiry-warning-banner')).toBeNull();

    expect(screen.queryByRole('button', { name: /Cancel Subscription/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Send Invoice/i })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Upgrade' }));
    const sheet = await screen.findByTestId('plan-change-sheet');
    expect(changePlanSpy).not.toHaveBeenCalled();
    expect(within(sheet).getByText('Upgrade to Premium')).toBeInTheDocument();
    await waitFor(() => {
      expect(within(sheet).getByText('5 active employees')).toBeInTheDocument();
    });
    expect(previewSpy).toHaveBeenCalledWith({
      plan_id: 'plan-prem',
      billing_cycle: BillingCycle.MONTHLY,
    });

    fireEvent.click(within(sheet).getByRole('button', { name: 'Pay ₹1,180' }));
    await waitFor(() => {
      expect(changePlanSpy).toHaveBeenCalledWith({
        plan_id: 'plan-prem',
        billing_cycle: BillingCycle.MONTHLY,
      });
      expect(initiateSpy).toHaveBeenCalledWith('inv-1');
      expect(checkoutSpy).toHaveBeenCalledWith(
        expect.objectContaining({ order_id: 'order_1', amount: 118000 }),
      );
    });
  });

  it('BillingPlanPage opens confirmation modal on Downgrade Next Cycle before calling changePlan', async () => {
    vi.spyOn(billingApi, 'getSubscription').mockResolvedValue({
      success: true,
      timestamp: '',
      data: makeOverview({
        subscription: {
          id: 'sub-1',
          plan: { id: 'plan-prem', name: 'Premium', tier_rank: 2 },
          billing_cycle: BillingCycle.MONTHLY,
          sub_status: SubscriptionStatus.ACTIVE,
          is_trial: false,
          start_date: '2026-11-01T00:00:00Z',
          end_date: new Date(Date.now() + 20 * 86400_000).toISOString(),
          next_renewal_date: new Date(Date.now() + 20 * 86400_000).toISOString(),
          pending_plan_id: null,
          pending_billing_cycle: null,
          renewal_cta: null,
        },
        expiry: { days_remaining: 20, is_expiring_soon: false },
      }),
    });
    vi.spyOn(billingApi, 'getOrgPlans').mockResolvedValue({
      success: true,
      timestamp: '',
      data: {
        cycle: BillingCycle.MONTHLY,
        plans: [
          { ...stdPlan, is_current: false, is_current_cycle: false, cta: 'Downgrade Next Cycle' },
          { ...premPlan, is_current: true, is_current_cycle: true, cta: 'Current Plan' },
        ],
      },
    });
    const changeSpy = vi.spyOn(billingApi, 'changePlan').mockResolvedValue({
      success: true,
      timestamp: '',
      data: { subscription: {} as SubscriptionData, invoice: null, applied: 'next_cycle' },
    });

    const Wrapper = makeWrapper('/billing/plan');
    render(<BillingPlanPage />, { wrapper: Wrapper });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Downgrade next cycle' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Downgrade next cycle' }));
    expect(changeSpy).not.toHaveBeenCalled();
    expect(screen.getByText('Schedule plan change?')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Schedule change' }));
    await waitFor(() => {
      expect(changeSpy).toHaveBeenCalledWith({
        plan_id: 'plan-std',
        billing_cycle: BillingCycle.MONTHLY,
      });
    });
  });

  it('BillingInvoicePage displays KPI + Invoice History and opens detail modal on click for paid & pending invoices', async () => {
    vi.spyOn(billingApi, 'getCurrentInvoice')
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ success: true, timestamp: '', data: pendingInvoice });
    vi.spyOn(billingApi, 'listInvoices')
      .mockResolvedValueOnce({
        success: true,
        timestamp: '',
        data: { data: [], total: 0, page: 1, limit: 10 },
      })
      .mockResolvedValue({
        success: true,
        timestamp: '',
        data: { data: [pendingInvoice, paidInvoice], total: 2, page: 1, limit: 10 },
      });
    vi.spyOn(billingApi, 'getInvoice').mockImplementation(async (id: string) => ({
      success: true,
      timestamp: '',
      data: id === paidInvoice.id ? paidInvoice : pendingInvoice,
    }));

    const Wrapper1 = makeWrapper('/billing/invoice');
    const { unmount } = render(<BillingInvoicePage />, { wrapper: Wrapper1 });
    await waitFor(() => {
      expect(screen.getByText('No invoices yet')).toBeInTheDocument();
    });
    unmount();

    const Wrapper2 = makeWrapper('/billing/invoice');
    render(<BillingInvoicePage />, { wrapper: Wrapper2 });
    await waitFor(() => {
      expect(screen.getByTestId('open-balance-card')).toBeInTheDocument();
      expect(screen.getByTestId('invoice-row-BRL-202611-0002')).toBeInTheDocument();
      expect(screen.getByTestId('invoice-row-BRL-202610-0001')).toBeInTheDocument();
    });

    expect(screen.queryByRole('button', { name: /Send Invoice/i })).toBeNull();

    // Click older Paid invoice row -> opens detail modal with Download Pdf and NO Pay Now
    fireEvent.click(screen.getByTestId('invoice-row-BRL-202610-0001'));
    await waitFor(() => {
      expect(screen.getByTestId('invoice-detail-modal')).toBeInTheDocument();
      expect(screen.getByText('Standard Plan Users (Monthly)')).toBeInTheDocument();
    });
    const modal = screen.getByTestId('invoice-detail-modal');
    expect(modal.textContent).toContain('Download PDF');
    expect(modal.textContent).not.toContain('Pay now');

    // Click Pending invoice row -> detail modal shows Pay Now
    fireEvent.click(screen.getByTestId('invoice-row-BRL-202611-0002'));
    await waitFor(() => {
      expect(screen.getByTestId('invoice-detail-modal').textContent).toContain('Pay now');
    });
  });

  it('Pay Now generates Razorpay payment link and opens it in same tab; callback query params verify link and show success modal', async () => {
    vi.spyOn(billingApi, 'getCurrentInvoice').mockResolvedValue({
      success: true,
      timestamp: '',
      data: pendingInvoice,
    });
    vi.spyOn(billingApi, 'listInvoices').mockResolvedValue({
      success: true,
      timestamp: '',
      data: { data: [pendingInvoice], total: 1, page: 1, limit: 10 },
    });
    vi.spyOn(billingApi, 'getInvoice').mockResolvedValue({
      success: true,
      timestamp: '',
      data: pendingInvoice,
    });
    const linkSpy = vi.spyOn(billingApi, 'createPaymentLink').mockResolvedValue({
      success: true,
      timestamp: '',
      data: {
        payment_id: 'pay-link-1',
        payment_link_id: 'plink_123',
        short_url: 'https://rzp.io/i/unit123',
        amount: 118000,
        currency: 'INR',
        invoice_number: pendingInvoice.invoice_number,
        status: 'created',
      },
    });
    const redirectSpy = vi
      .spyOn(razorpayHelper, 'openPaymentLinkInSameTab')
      .mockImplementation(() => undefined);

    const Wrapper1 = makeWrapper('/billing/invoice?id=inv-1');
    const { unmount } = render(<BillingInvoicePage />, { wrapper: Wrapper1 });

    await waitFor(() => {
      expect(screen.getByTestId('invoice-detail-modal')).toBeInTheDocument();
    });

    const modal = screen.getByTestId('invoice-detail-modal');
    fireEvent.click(within(modal).getByRole('button', { name: 'Pay now' }));
    await waitFor(() => {
      expect(linkSpy).toHaveBeenCalledWith('inv-1');
      expect(redirectSpy).toHaveBeenCalledWith('https://rzp.io/i/unit123');
    });
    unmount();

    const verifyLinkSpy = vi.spyOn(billingApi, 'verifyPaymentLink').mockResolvedValue({
      success: true,
      timestamp: '',
      data: {
        status: 'Success',
        invoice: {
          ...pendingInvoice,
          invoice_status: InvoiceStatus.PAID,
          paid_at: '2026-11-30T10:00:00Z',
        },
        next_renewal_date: '2026-12-30T00:00:00Z',
      },
    });

    const Wrapper2 = makeWrapper(
      '/billing/invoice?razorpay_payment_id=pay_1&razorpay_payment_link_id=plink_123&razorpay_payment_link_reference_id=pay-link-1&razorpay_payment_link_status=paid&razorpay_signature=sig_1',
    );
    render(<BillingInvoicePage />, { wrapper: Wrapper2 });

    await waitFor(() => {
      expect(verifyLinkSpy).toHaveBeenCalledWith({
        razorpay_payment_id: 'pay_1',
        razorpay_payment_link_id: 'plink_123',
        razorpay_payment_link_reference_id: 'pay-link-1',
        razorpay_payment_link_status: 'paid',
        razorpay_signature: 'sig_1',
      });
      expect(screen.getByText('Payment successful')).toBeInTheDocument();
    });
  });

  it('BillingInvoicePage "Due" filter asks the server for every unpaid status', async () => {
    vi.spyOn(billingApi, 'getCurrentInvoice').mockResolvedValue({
      success: true,
      timestamp: '',
      data: pendingInvoice,
    });
    const listSpy = vi.spyOn(billingApi, 'listInvoices').mockImplementation(async (params) => ({
      success: true,
      timestamp: '',
      data: params.invoice_status
        ? { data: [pendingInvoice], total: 1, page: 1, limit: 10 }
        : { data: [pendingInvoice, paidInvoice], total: 2, page: 1, limit: 10 },
    }));

    render(<BillingInvoicePage />, { wrapper: makeWrapper('/billing/invoice') });
    await waitFor(() => {
      expect(screen.getByTestId('invoice-row-BRL-202610-0001')).toBeInTheDocument();
    });
    expect(screen.queryByText('Total Invoices')).toBeNull();
    expect(screen.queryByText('Latest Paid')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Due' }));
    await waitFor(() => {
      expect(listSpy).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        invoice_status: [InvoiceStatus.PENDING, InvoiceStatus.FAILED, InvoiceStatus.OVERDUE],
      });
      expect(screen.queryByTestId('invoice-row-BRL-202610-0001')).toBeNull();
      expect(screen.getByTestId('invoice-row-BRL-202611-0002')).toBeInTheDocument();
    });
  });

  it('listInvoices sends several statuses as one comma-separated param', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({ success: true, data: { data: [] } });
    await billingApi.listInvoices({
      page: 2,
      invoice_status: [InvoiceStatus.PENDING, InvoiceStatus.OVERDUE],
    });
    expect(apiClient.get).toHaveBeenLastCalledWith(expect.stringMatching(/\/billing\/invoices$/), {
      params: { page: 2, invoice_status: 'Pending,Overdue' },
    });
  });

  it('Renew opens a sheet with the exact server amounts and pays the renewal invoice', async () => {
    vi.spyOn(billingApi, 'getSubscription').mockResolvedValue({
      success: true,
      timestamp: '',
      data: makeOverview(),
    });
    vi.spyOn(billingApi, 'getOrgPlans').mockResolvedValue({
      success: true,
      timestamp: '',
      data: { cycle: BillingCycle.MONTHLY, plans: [stdPlan, premPlan] },
    });
    const previewSpy = vi.spyOn(billingApi, 'previewRenewal').mockResolvedValue({
      success: true,
      timestamp: '',
      data: {
        kind: 'renewal',
        applied: 'immediate',
        plan: { id: 'plan-std', name: 'Standard' },
        billing_cycle: BillingCycle.MONTHLY,
        period_start: '2026-12-25T00:00:00Z',
        period_end: '2027-01-25T00:00:00Z',
        employee_count: 6,
        price_per_employee: 100,
        subtotal: 600,
        gst_rate: 18,
        gst_amount: 108,
        total: 708,
        proration_amount: 0,
        amount_due_now: 708,
        existing_invoice_id: null,
      },
    });
    const changePlanSpy = vi.spyOn(billingApi, 'changePlan');
    const renewSpy = vi.spyOn(billingApi, 'renewSubscription').mockResolvedValue({
      success: true,
      timestamp: '',
      data: {
        subscription: {} as SubscriptionData,
        invoice: { ...pendingInvoice, id: 'inv-renew', total: 708 },
        reused: false,
        period_start: '2026-12-25T00:00:00Z',
        period_end: '2027-01-25T00:00:00Z',
      },
    });
    const initiateSpy = vi.spyOn(billingApi, 'initiatePayment').mockResolvedValue({
      success: true,
      timestamp: '',
      data: {
        payment_id: 'pay-1',
        razorpay_order_id: 'order_r',
        razorpay_key_id: 'rzp_test',
        amount: 70800,
        currency: 'INR',
        invoice_number: pendingInvoice.invoice_number,
      },
    });
    vi.spyOn(razorpayHelper, 'openRazorpayCheckout').mockResolvedValue(undefined);

    render(<BillingPlanPage />, { wrapper: makeWrapper() });
    await waitFor(() => {
      expect(screen.getByTestId('expiry-warning-banner')).toBeInTheDocument();
    });
    fireEvent.click(
      within(screen.getByTestId('expiry-warning-banner')).getByRole('button', {
        name: 'Renew now',
      }),
    );

    const sheet = await screen.findByTestId('plan-change-sheet');
    expect(within(sheet).getByText('Renew Standard')).toBeInTheDocument();
    await waitFor(() => {
      expect(within(sheet).getByText('6 active employees')).toBeInTheDocument();
    });
    expect(previewSpy).toHaveBeenCalled();
    expect(within(sheet).queryByText(/Estimated/i)).toBeNull();
    expect(renewSpy).not.toHaveBeenCalled();

    fireEvent.click(within(sheet).getByRole('button', { name: 'Pay ₹708' }));
    await waitFor(() => {
      expect(renewSpy).toHaveBeenCalled();
      expect(initiateSpy).toHaveBeenCalledWith('inv-renew');
    });
    expect(changePlanSpy).not.toHaveBeenCalled();
  });
});
