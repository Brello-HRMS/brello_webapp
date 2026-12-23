import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { showToast } from '../../ToastFeature/ShowToast';
import {
  getSubscription,
  getOrgPlans,
  changePlan,
  previewChangePlan,
  previewRenewal,
  renewSubscription,
  cancelPendingChange,
  getCurrentInvoice,
  getInvoice,
  listInvoices,
  getInvoicePdfUrl,
  sendInvoiceEmail,
  getBillingProfile,
  upsertBillingProfile,
  initiatePayment,
  verifyPayment,
  createPaymentLink,
  verifyPaymentLink,
} from '../api';

import type { ApiError } from '../../../types/common';
import type {
  BillingCycle,
  ChangePlanRequest,
  InvoiceStatus,
  SendInvoiceRequest,
  UpsertBillingProfileRequest,
  VerifyPaymentRequest,
  VerifyPaymentLinkRequest,
} from '../types';

export const SUBSCRIPTION_KEY = ['billing', 'subscription'];
export const PLANS_KEY = ['billing', 'plans'];
export const CURRENT_INVOICE_KEY = ['billing', 'invoices', 'current'];
export const INVOICE_LIST_KEY = ['billing', 'invoices', 'list'];
export const BILLING_PROFILE_KEY = ['billing', 'profile'];

// ── Subscription / Plans ──────────────────────────────────────────────────────

export const useSubscription = (opts?: { enabled?: boolean }) =>
  useQuery({
    queryKey: SUBSCRIPTION_KEY,
    queryFn: getSubscription,
    enabled: opts?.enabled ?? true,
  });

export const useOrgPlans = (cycle: string = 'Monthly') =>
  useQuery({
    queryKey: [...PLANS_KEY, cycle],
    queryFn: () => getOrgPlans(cycle),
  });

export const useChangePlan = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: ChangePlanRequest) => changePlan(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: SUBSCRIPTION_KEY });
      qc.invalidateQueries({ queryKey: PLANS_KEY });
      qc.invalidateQueries({ queryKey: CURRENT_INVOICE_KEY });
      qc.invalidateQueries({ queryKey: INVOICE_LIST_KEY });
    },
    onError: (error: ApiError) => {
      showToast(error?.data?.message || 'Failed to change plan. Please try again.', 'error');
    },
  });
};

/** Exact amounts for a change or renewal, fetched while the confirm sheet is open. */
export const useBillingPreview = (
  target:
    | { kind: 'renewal' }
    | { kind: 'change'; plan_id: string; billing_cycle: BillingCycle }
    | null,
) =>
  useQuery({
    queryKey: ['billing', 'preview', target],
    queryFn: () =>
      target?.kind === 'change'
        ? previewChangePlan({ plan_id: target.plan_id, billing_cycle: target.billing_cycle })
        : previewRenewal(),
    enabled: !!target,
    retry: false,
    staleTime: 0,
  });

export const useRenewSubscription = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: renewSubscription,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: SUBSCRIPTION_KEY });
      qc.invalidateQueries({ queryKey: PLANS_KEY });
      qc.invalidateQueries({ queryKey: CURRENT_INVOICE_KEY });
      qc.invalidateQueries({ queryKey: INVOICE_LIST_KEY });
    },
    onError: (error: ApiError) => {
      showToast(error?.data?.message || 'Failed to renew. Please try again.', 'error');
    },
  });
};

export const useCancelPendingChange = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: cancelPendingChange,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: SUBSCRIPTION_KEY });
      qc.invalidateQueries({ queryKey: PLANS_KEY });
      showToast('Pending plan change has been cancelled.', 'success');
    },
    onError: (error: ApiError) => {
      showToast(error?.data?.message || 'Failed to cancel plan change.', 'error');
    },
  });
};

// ── Invoices ──────────────────────────────────────────────────────────────────

export const useCurrentInvoice = () =>
  useQuery({
    queryKey: CURRENT_INVOICE_KEY,
    queryFn: getCurrentInvoice,
    retry: false,
  });

export const useInvoice = (id: string) =>
  useQuery({
    queryKey: ['billing', 'invoices', id],
    queryFn: () => getInvoice(id),
    enabled: !!id,
  });

export const useInvoiceList = (params: {
  page?: number;
  limit?: number;
  invoice_status?: InvoiceStatus | InvoiceStatus[];
}) =>
  useQuery({
    queryKey: [...INVOICE_LIST_KEY, params],
    queryFn: () => listInvoices(params),
  });

export const useInvoicePdfUrl = () =>
  useMutation({
    mutationFn: (invoiceId: string) => getInvoicePdfUrl(invoiceId),
    onError: () => {
      showToast('Failed to generate PDF. Please try again.', 'error');
    },
  });

export const useSendInvoiceEmail = () =>
  useMutation({
    mutationFn: ({ invoiceId, email }: { invoiceId: string; email?: string }) =>
      sendInvoiceEmail(invoiceId, email ? ({ email } as SendInvoiceRequest) : undefined),
    onSuccess: (res) => {
      const recipients = res?.data?.sent_to?.join(', ');
      showToast(
        recipients ? `Invoice sent to ${recipients}` : 'Invoice sent successfully',
        'success',
      );
    },
    onError: (error: ApiError) => {
      showToast(error?.data?.message || 'Failed to send invoice email.', 'error');
    },
  });

// ── Billing Profile ───────────────────────────────────────────────────────────

export const useBillingProfile = (enabled = true) =>
  useQuery({
    queryKey: BILLING_PROFILE_KEY,
    queryFn: getBillingProfile,
    enabled,
  });

export const useUpsertBillingProfile = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: UpsertBillingProfileRequest) => upsertBillingProfile(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: BILLING_PROFILE_KEY });
      showToast('Billing profile updated successfully.', 'success');
    },
    onError: (error: ApiError) => {
      showToast(error?.data?.message || 'Failed to save billing profile.', 'error');
    },
  });
};

// ── Payments ──────────────────────────────────────────────────────────────────

export const useInitiatePayment = () =>
  useMutation({
    mutationFn: (invoiceId: string) => initiatePayment(invoiceId),
    onError: (error: ApiError) => {
      showToast(error?.data?.message || 'Failed to initiate payment. Please try again.', 'error');
    },
  });

export const useVerifyPayment = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: VerifyPaymentRequest) => verifyPayment(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: SUBSCRIPTION_KEY });
      qc.invalidateQueries({ queryKey: PLANS_KEY });
      qc.invalidateQueries({ queryKey: CURRENT_INVOICE_KEY });
      qc.invalidateQueries({ queryKey: INVOICE_LIST_KEY });
    },
    onError: () => {
      showToast(
        'Payment verification failed. Please contact support if amount was deducted.',
        'error',
      );
    },
  });
};

export const useCreatePaymentLink = () =>
  useMutation({
    mutationFn: (invoiceId: string) => createPaymentLink(invoiceId),
    onError: (error: ApiError) => {
      showToast(
        error?.data?.message || 'Failed to generate payment link. Please try again.',
        'error',
      );
    },
  });

export const useVerifyPaymentLink = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: VerifyPaymentLinkRequest) => verifyPaymentLink(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: SUBSCRIPTION_KEY });
      qc.invalidateQueries({ queryKey: PLANS_KEY });
      qc.invalidateQueries({ queryKey: CURRENT_INVOICE_KEY });
      qc.invalidateQueries({ queryKey: INVOICE_LIST_KEY });
    },
    onError: (error: ApiError) => {
      showToast(
        error?.data?.message ||
          'Payment verification failed. Please contact support if amount was deducted.',
        'error',
      );
    },
  });
};
