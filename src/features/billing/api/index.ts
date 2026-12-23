import { apiClient } from '../../../lib/axios';
import { envVars } from '../../../utils/envVars';

import type {
  SubscriptionResponse,
  OrgPlansResponse,
  SingleInvoiceResponse,
  InvoiceListResponse,
  PdfUrlResponse,
  InitiatePaymentResponse,
  VerifyPaymentRequest,
  VerifyPaymentResponse,
  PaymentLinkResponse,
  VerifyPaymentLinkRequest,
  InvoiceStatus,
  ChangePlanRequest,
  ChangePlanResponse,
  BillingPreviewResponse,
  RenewResponse,
  CancelSubscriptionResponse,
  SendInvoiceRequest,
  SendInvoiceResponse,
  BillingProfileResponse,
  UpsertBillingProfileRequest,
} from '../types';

const BASE = `${envVars.BRELLO_BASE_API}/billing`;

// ── Subscription / Plans ──────────────────────────────────────────────────────

export const getSubscription = (): Promise<SubscriptionResponse> =>
  apiClient.get(`${BASE}/overview`);

export const getOrgPlans = (cycle: string = 'Monthly'): Promise<OrgPlansResponse> =>
  apiClient.get(`${BASE}/plans?cycle=${cycle}`);

export const changePlan = (data: ChangePlanRequest): Promise<ChangePlanResponse> =>
  apiClient.post(`${BASE}/subscriptions/change-plan`, data);

/** Exact amounts for a proposed change. Creates nothing. */
export const previewChangePlan = (data: ChangePlanRequest): Promise<BillingPreviewResponse> =>
  apiClient.post(`${BASE}/subscriptions/change-plan/preview`, data);

/** Exact amounts for renewing the current (or scheduled) plan. Creates nothing. */
export const previewRenewal = (): Promise<BillingPreviewResponse> =>
  apiClient.get(`${BASE}/subscriptions/renew/preview`);

/**
 * Issues the invoice for the next period (or returns the unpaid one). Paying
 * it extends the subscription.
 */
export const renewSubscription = (): Promise<RenewResponse> =>
  apiClient.post(`${BASE}/subscriptions/renew`);

export const cancelPendingChange = (): Promise<CancelSubscriptionResponse> =>
  apiClient.post(`${BASE}/subscriptions/cancel-pending-change`);

// ── Invoices ──────────────────────────────────────────────────────────────────

export const getCurrentInvoice = async (): Promise<SingleInvoiceResponse | null> => {
  try {
    return await apiClient.get(`${BASE}/invoices/current`);
  } catch (err: unknown) {
    const apiErr = err as { status?: number; response?: { status?: number } };
    if (apiErr?.status === 404 || apiErr?.response?.status === 404) return null;
    throw err;
  }
};

export const getInvoice = (id: string): Promise<SingleInvoiceResponse> =>
  apiClient.get(`${BASE}/invoices/${id}`);

export const listInvoices = ({
  invoice_status,
  ...params
}: {
  page?: number;
  limit?: number;
  /** One status or several; several are sent comma-separated. */
  invoice_status?: InvoiceStatus | InvoiceStatus[];
}): Promise<InvoiceListResponse> =>
  apiClient.get(`${BASE}/invoices`, {
    params: {
      ...params,
      ...(invoice_status && (!Array.isArray(invoice_status) || invoice_status.length > 0)
        ? {
            invoice_status: Array.isArray(invoice_status)
              ? invoice_status.join(',')
              : invoice_status,
          }
        : {}),
    },
  });

export const getInvoicePdfUrl = (id: string): Promise<PdfUrlResponse> =>
  apiClient.get(`${BASE}/invoices/${id}/pdf`);

export const sendInvoiceEmail = (
  id: string,
  data?: SendInvoiceRequest,
): Promise<SendInvoiceResponse> => apiClient.post(`${BASE}/invoices/${id}/send`, data ?? {});

// ── Billing Profile ───────────────────────────────────────────────────────────

export const getBillingProfile = (): Promise<BillingProfileResponse> =>
  apiClient.get(`${BASE}/profile`);

export const upsertBillingProfile = (
  data: UpsertBillingProfileRequest,
): Promise<BillingProfileResponse> => apiClient.put(`${BASE}/profile`, data);

// ── Payments ──────────────────────────────────────────────────────────────────

export const initiatePayment = (invoiceId: string): Promise<InitiatePaymentResponse> =>
  apiClient.post(`${BASE}/payments/initiate`, { invoice_id: invoiceId });

export const verifyPayment = (data: VerifyPaymentRequest): Promise<VerifyPaymentResponse> =>
  apiClient.post(`${BASE}/payments/verify`, data);

export const createPaymentLink = (invoiceId: string): Promise<PaymentLinkResponse> =>
  apiClient.post(`${BASE}/payments/link`, { invoice_id: invoiceId });

export const verifyPaymentLink = (data: VerifyPaymentLinkRequest): Promise<VerifyPaymentResponse> =>
  apiClient.post(`${BASE}/payments/verify-link`, data);
