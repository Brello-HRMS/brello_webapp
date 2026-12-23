import React from 'react';
import { Loader2 } from 'lucide-react';

import { Modal } from '../../../../components/common/Modal/Modal';
import { Button } from '../../../../components/common/Button/Button';
import { showToast } from '../../../ToastFeature/ShowToast';
import { useBillingPreview, useChangePlan, useRenewSubscription } from '../../hooks';
import { useInvoiceCheckout } from '../../hooks/useInvoiceCheckout';
import { useBillingProfileGate } from '../../hooks/useBillingProfileGate';
import { BillingCycle } from '../../types';
import { formatRupees } from '../../utils/format';

import styles from './PlanChangeSheet.module.scss';

import type { ApiError } from '../../../../types/common';
import type { PlanAction } from '../../utils/planAction';
import type { BillingPreview, PlanData, VerifyPaymentData } from '../../types';

interface PlanChangeSheetProps {
  isOpen: boolean;
  /** Plan to change to. Not needed to renew: the server renews the current plan. */
  plan: PlanData | null;
  action: PlanAction | null;
  cycle: BillingCycle;
  onClose: () => void;
  onPaid: (data: VerifyPaymentData) => void;
}

const fmtDate = (date: string) =>
  new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

const getTitle = (action: PlanAction | null, planName: string) => {
  switch (action) {
    case 'upgrade':
      return `Upgrade to ${planName}`;
    case 'switch_to_annual':
      return 'Switch to annual billing';
    case 'renew':
      return `Renew ${planName}`;
    default:
      return `Choose ${planName}`;
  }
};

const getSubtitle = (preview: BillingPreview) => {
  const billed = preview.billing_cycle === BillingCycle.ANNUAL ? 'annually' : 'monthly';
  if (preview.applied === 'next_cycle') {
    return `${preview.plan.name} plan, billed ${billed}. Starts on ${fmtDate(preview.period_start)}; nothing is charged today.`;
  }
  if (preview.kind === 'renewal') {
    return `${preview.plan.name} plan, billed ${billed}. Paying extends your plan to ${fmtDate(preview.period_end)}.`;
  }
  return `${preview.plan.name} plan, billed ${billed}. Your new plan starts as soon as the payment goes through.`;
};

/**
 * Confirms a plan change that is charged now (upgrade, switch to annual,
 * renew) with the exact amounts from the server, then goes straight to
 * checkout.
 */
export const PlanChangeSheet: React.FC<PlanChangeSheetProps> = ({
  isOpen,
  plan,
  action,
  cycle,
  onClose,
  onPaid,
}) => {
  const isRenew = action === 'renew';
  const previewTarget = !isOpen
    ? null
    : isRenew
      ? ({ kind: 'renewal' } as const)
      : plan
        ? ({ kind: 'change', plan_id: plan.id, billing_cycle: cycle } as const)
        : null;

  const {
    data: previewRes,
    isLoading: isPreviewLoading,
    error: previewError,
    refetch: refetchPreview,
  } = useBillingPreview(previewTarget);
  const preview = previewRes?.data ?? null;

  const { mutate: changePlan, isPending: isChanging } = useChangePlan();
  const { mutate: renew, isPending: isRenewing } = useRenewSubscription();
  const { payInvoice, isPaying } = useInvoiceCheckout(onPaid);
  const { requireProfile, profileModal } = useBillingProfileGate();

  const isBusy = isChanging || isRenewing || isPaying;
  const planName = preview?.plan.name ?? plan?.name ?? 'plan';
  const isAnnual = (preview?.billing_cycle ?? cycle) === BillingCycle.ANNUAL;
  const previewErrorMessage = previewError
    ? (previewError as unknown as ApiError)?.data?.message ||
      "Couldn't work out the amount. Please try again."
    : null;

  const startRenew = () => {
    renew(undefined, {
      onSuccess: (res) => {
        const { invoice } = res.data;
        onClose();
        if (Number(invoice.total) <= 0) {
          showToast(`${planName} plan renewed.`, 'success');
          return;
        }
        void payInvoice(invoice.id, `${planName} plan renewal`);
      },
    });
  };

  const startChange = () => {
    if (!plan) return;
    changePlan(
      { plan_id: plan.id, billing_cycle: cycle },
      {
        onSuccess: (res) => {
          const { applied, invoice } = res.data;
          onClose();
          if (applied === 'next_cycle') {
            showToast(
              'Plan change scheduled. It takes effect when your current plan ends.',
              'success',
            );
            return;
          }
          if (!invoice || Number(invoice.total) <= 0) {
            showToast(`${plan.name} plan is now active.`, 'success');
            return;
          }
          void payInvoice(invoice.id, `${plan.name} plan (${cycle.toLowerCase()})`);
        },
      },
    );
  };

  const handleConfirm = () => {
    void requireProfile(isRenew ? startRenew : startChange);
  };

  const confirmLabel = !preview
    ? 'Pay'
    : preview.applied === 'next_cycle'
      ? 'Schedule change'
      : preview.amount_due_now > 0
        ? `Pay ${formatRupees(preview.amount_due_now)}`
        : 'Confirm';

  return (
    <>
      <Modal isOpen={isOpen && (!!plan || isRenew)} onClose={isBusy ? undefined : onClose}>
        <div className={styles.sheet} data-testid="plan-change-sheet">
          <h3 className={styles.title}>{getTitle(action, planName)}</h3>

          {isPreviewLoading && (
            <p className={styles.note} role="status">
              <Loader2 size={14} className={styles.spin} aria-hidden /> Working out the amount…
            </p>
          )}

          {previewErrorMessage && (
            <div className={styles.error} role="alert">
              <p>{previewErrorMessage}</p>
              <Button variant="outline" size="sm" onClick={() => void refetchPreview()}>
                Try again
              </Button>
            </div>
          )}

          {preview && (
            <>
              <p className={styles.subtitle}>{getSubtitle(preview)}</p>

              <dl className={styles.summary}>
                <div className={styles.row}>
                  <dt>Seats</dt>
                  <dd>
                    {preview.employee_count} active employee
                    {preview.employee_count === 1 ? '' : 's'}
                  </dd>
                </div>
                <div className={styles.row}>
                  <dt>Price</dt>
                  <dd>
                    {formatRupees(preview.price_per_employee)} per employee /{' '}
                    {isAnnual ? 'year' : 'month'}
                  </dd>
                </div>
                <div className={styles.row}>
                  <dt>Period</dt>
                  <dd>
                    {fmtDate(preview.period_start)} – {fmtDate(preview.period_end)}
                  </dd>
                </div>
                <div className={styles.row}>
                  <dt>Subtotal</dt>
                  <dd>{formatRupees(preview.subtotal)}</dd>
                </div>
                <div className={styles.row}>
                  <dt>GST ({preview.gst_rate}%)</dt>
                  <dd>{formatRupees(preview.gst_amount)}</dd>
                </div>
                <div className={`${styles.row} ${styles.totalRow}`}>
                  <dt>{preview.applied === 'next_cycle' ? 'Total at renewal' : 'Total'}</dt>
                  <dd>{formatRupees(preview.total)}</dd>
                </div>
              </dl>

              {preview.existing_invoice_id && (
                <p className={styles.note}>
                  You already have an unpaid invoice for this. Paying it completes the change.
                </p>
              )}
            </>
          )}

          <div className={styles.actions}>
            <Button variant="outline" onClick={onClose} disabled={isBusy}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={handleConfirm}
              isLoading={isBusy}
              disabled={!preview}
            >
              {confirmLabel}
            </Button>
          </div>
        </div>
      </Modal>
      {profileModal}
    </>
  );
};
