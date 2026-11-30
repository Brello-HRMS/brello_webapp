import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { showToast } from '../../ToastFeature/ShowToast';
import {
  getSubscription,
  getOrgPlans,
  changePlan,
  cancelPendingChange,
  getCurrentInvoice,
  getInvoice,
  listInvoices,
  getInvoicePdfUrl,
  initiatePayment,
  verifyPayment,
  createPaymentLink,
  verifyPaymentLink,
} from '../api';

import type { ApiError } from '../../../types/common';
import type {
  ChangePlanRequest,
  InvoiceStatus,
  VerifyPaymentRequest,
  VerifyPaymentLinkRequest,
} from '../types';

export const SUBSCRIPTION_KEY = ['billing', 'subscription'];
export const PLANS_KEY = ['billing', 'plans'];
export const CURRENT_INVOICE_KEY = ['billing', 'invoices', 'current'];
export const INVOICE_LIST_KEY = ['billing', 'invoices', 'list'];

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
  invoice_status?: InvoiceStatus;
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
