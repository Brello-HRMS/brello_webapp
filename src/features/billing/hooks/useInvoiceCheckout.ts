import { useCallback, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';

import { showToast } from '../../ToastFeature/ShowToast';
import { getAuthUser } from '../../../utils/authUtils';

import { openRazorpayCheckout } from './useRazorpay';

import { BILLING_PROFILE_KEY, useInitiatePayment, useVerifyPayment } from './index';

import type { BillingProfileResponse, VerifyPaymentData } from '../types';

/**
 * Pays an invoice in the Razorpay checkout popup, then verifies the payment.
 * `onPaid` receives the verified payment so the page can show the receipt.
 */
export const useInvoiceCheckout = (onPaid: (data: VerifyPaymentData) => void) => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { mutateAsync: initiatePayment } = useInitiatePayment();
  const { mutate: verifyPayment } = useVerifyPayment();
  const [payingInvoiceId, setPayingInvoiceId] = useState<string | null>(null);

  const payInvoice = useCallback(
    async (invoiceId: string, description?: string) => {
      setPayingInvoiceId(invoiceId);
      try {
        const { data: order } = await initiatePayment(invoiceId);
        const profile = qc.getQueryData<BillingProfileResponse>(BILLING_PROFILE_KEY)?.data;
        const user = getAuthUser();
        await openRazorpayCheckout({
          key: order.razorpay_key_id,
          amount: order.amount,
          currency: order.currency,
          order_id: order.razorpay_order_id,
          name: 'Brello',
          description: description ?? `Invoice ${order.invoice_number}`,
          prefill: {
            name:
              profile?.legal_business_name ||
              [user?.first_name, user?.last_name].filter(Boolean).join(' ') ||
              undefined,
            email: profile?.billing_email || user?.email || undefined,
          },
          handler: (args) => {
            verifyPayment(args, {
              onSuccess: (res) => onPaid(res.data),
              onSettled: () => setPayingInvoiceId(null),
            });
          },
          modal: {
            ondismiss: () => {
              setPayingInvoiceId(null);
              showToast('Payment not completed. You can pay it any time from Invoices.', 'info', {
                label: 'View invoice',
                onClick: () => navigate(`/billing/invoice?id=${invoiceId}`),
              });
            },
          },
        });
      } catch (err: unknown) {
        setPayingInvoiceId(null);
        // API errors are already shown by useInitiatePayment; this covers the SDK failing to load.
        if (err instanceof Error) showToast(err.message, 'error');
      }
    },
    [initiatePayment, verifyPayment, qc, navigate, onPaid],
  );

  return { payInvoice, payingInvoiceId, isPaying: payingInvoiceId !== null };
};
