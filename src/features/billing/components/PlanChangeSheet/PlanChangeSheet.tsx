import React from 'react';

import { Modal } from '../../../../components/common/Modal/Modal';
import { Button } from '../../../../components/common/Button/Button';
import { showToast } from '../../../ToastFeature/ShowToast';
import { useChangePlan } from '../../hooks';
import { useInvoiceCheckout } from '../../hooks/useInvoiceCheckout';
import { useBillingProfileGate } from '../../hooks/useBillingProfileGate';
import { BillingCycle } from '../../types';
import { formatRupees } from '../../utils/format';

import styles from './PlanChangeSheet.module.scss';

import type { PlanAction } from '../../utils/planAction';
import type { PlanData, VerifyPaymentData } from '../../types';

interface PlanChangeSheetProps {
  isOpen: boolean;
  plan: PlanData | null;
  action: PlanAction | null;
  cycle: BillingCycle;
  activeEmployees: number;
  onClose: () => void;
  onPaid: (data: VerifyPaymentData) => void;
}

const getTitle = (action: PlanAction | null, plan: PlanData) => {
  switch (action) {
    case 'upgrade':
      return `Upgrade to ${plan.name}`;
    case 'switch_to_annual':
      return 'Switch to annual billing';
    case 'renew':
      return `Renew ${plan.name}`;
    default:
      return `Choose ${plan.name}`;
  }
};

/**
 * Confirms a plan change that is charged now (upgrade, switch to annual, renew)
 * and takes the user straight to checkout.
 */
export const PlanChangeSheet: React.FC<PlanChangeSheetProps> = ({
  isOpen,
  plan,
  action,
  cycle,
  activeEmployees,
  onClose,
  onPaid,
}) => {
  const { mutate: changePlan, isPending: isChanging } = useChangePlan();
  const { payInvoice, isPaying } = useInvoiceCheckout(onPaid);
  const { requireProfile, profileModal } = useBillingProfileGate();

  const isAnnual = cycle === BillingCycle.ANNUAL;
  const estimate = plan
    ? isAnnual
      ? plan.estimated_total_annual
      : plan.estimated_total_monthly
    : null;
  const unitPrice = plan
    ? isAnnual
      ? plan.price_per_employee_annual
      : plan.price_per_employee_monthly
    : 0;
  const isBusy = isChanging || isPaying;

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
    void requireProfile(startChange);
  };

  return (
    <>
      <Modal isOpen={isOpen && !!plan} onClose={isBusy ? undefined : onClose}>
        {plan && estimate && (
          <div className={styles.sheet} data-testid="plan-change-sheet">
            <h3 className={styles.title}>{getTitle(action, plan)}</h3>
            <p className={styles.subtitle}>
              {plan.name} plan, billed {isAnnual ? 'annually' : 'monthly'}. Your new plan starts as
              soon as the payment goes through.
            </p>

            <dl className={styles.summary}>
              <div className={styles.row}>
                <dt>Seats</dt>
                <dd>
                  {activeEmployees} active employee{activeEmployees === 1 ? '' : 's'}
                </dd>
              </div>
              <div className={styles.row}>
                <dt>Price</dt>
                <dd>
                  {formatRupees(unitPrice)} per employee / {isAnnual ? 'year' : 'month'}
                </dd>
              </div>
              <div className={styles.row}>
                <dt>Subtotal</dt>
                <dd>{formatRupees(estimate.subtotal)}</dd>
              </div>
              <div className={styles.row}>
                <dt>GST</dt>
                <dd>{formatRupees(estimate.gst_amount)}</dd>
              </div>
              <div className={`${styles.row} ${styles.totalRow}`}>
                <dt>Total</dt>
                <dd>{formatRupees(estimate.total)}</dd>
              </div>
            </dl>

            <p className={styles.note}>
              Estimated from today&apos;s active employees. The invoice shows the final amount.
            </p>

            <div className={styles.actions}>
              <Button variant="outline" onClick={onClose} disabled={isBusy}>
                Cancel
              </Button>
              <Button variant="primary" onClick={handleConfirm} isLoading={isBusy}>
                Pay {formatRupees(estimate.total)}
              </Button>
            </div>
          </div>
        )}
      </Modal>
      {profileModal}
    </>
  );
};
