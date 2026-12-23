import React, { useCallback, useState } from 'react';
import { Loader2, Clock, TriangleAlert, X, CreditCard } from 'lucide-react';

import { PageHeader } from '../../components/common/PageHeader/PageHeader';
import { Button } from '../../components/common/Button/Button';
import { ErrorState } from '../../components/common/ErrorState/ErrorState';
import { WarningModal } from '../../components/common/WarningModal/WarningModal';
import { CurrentPlanSummary } from '../../features/billing/components/CurrentPlanSummary/CurrentPlanSummary';
import { PricingSection } from '../../features/billing/components/PricingSection/PricingSection';
import { PlanChangeSheet } from '../../features/billing/components/PlanChangeSheet/PlanChangeSheet';
import { PaymentSuccessModal } from '../../features/billing/components/PaymentSuccessModal/PaymentSuccessModal';
import {
  useSubscription,
  useOrgPlans,
  useChangePlan,
  useCancelPendingChange,
} from '../../features/billing/hooks';
import { useInvoiceCheckout } from '../../features/billing/hooks/useInvoiceCheckout';
import { useBillingProfileGate } from '../../features/billing/hooks/useBillingProfileGate';
import { showToast } from '../../features/ToastFeature/ShowToast';
import { BillingCycle, SubscriptionStatus } from '../../features/billing/types';
import { formatRupees } from '../../features/billing/utils/format';
import { isScheduledAction } from '../../features/billing/utils/planAction';
import { getAuthUser } from '../../utils/authUtils';

import styles from './BillingPlanPage.module.scss';

import type { PlanAction } from '../../features/billing/utils/planAction';
import type { PlanData, VerifyPaymentData } from '../../features/billing/types';

type PlanTarget = { plan: PlanData; action: PlanAction; cycle: BillingCycle };
/** Renewal needs no plan: the server renews the current (or scheduled) plan. */
type PayTarget = PlanTarget | { plan: PlanData | null; action: 'renew'; cycle: BillingCycle };

const fmtDate = (date: string, month: 'short' | 'long' = 'short') =>
  new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month, year: 'numeric' });

const PAGE_TITLE = 'Plan & subscription';
const PAGE_SUBTITLE = 'Your plan, seats and what you pay.';

const BillingPlanPage: React.FC = () => {
  const [selectedCycle, setSelectedCycle] = useState<BillingCycle | null>(null);
  const [payTarget, setPayTarget] = useState<PayTarget | null>(null);
  const [scheduleTarget, setScheduleTarget] = useState<PlanTarget | null>(null);
  const [successData, setSuccessData] = useState<VerifyPaymentData | null>(null);
  const [now] = useState(Date.now);

  const {
    data: subscriptionRes,
    isLoading: isSubLoading,
    isError: isSubError,
    refetch: refetchSub,
  } = useSubscription();
  const overview = subscriptionRes?.data;
  const subscription = overview?.subscription;
  const cycle = selectedCycle ?? subscription?.billing_cycle ?? BillingCycle.MONTHLY;

  const {
    data: plansRes,
    isLoading: isPlansLoading,
    isError: isPlansError,
    refetch: refetchPlans,
  } = useOrgPlans(cycle);

  const { mutate: doChangePlan, isPending: isScheduling } = useChangePlan();
  const { mutate: doCancelPending, isPending: isCancellingPending } = useCancelPendingChange();
  const handlePaid = useCallback((data: VerifyPaymentData) => setSuccessData(data), []);
  const { payInvoice, isPaying } = useInvoiceCheckout(handlePaid);
  const { requireProfile, profileModal } = useBillingProfileGate();

  const plans = plansRes?.data?.plans ?? [];
  const pendingInvoice = overview?.pending_invoice ?? null;
  const activeEmployees = overview?.employee_billing?.active_employees ?? 0;

  const hasSub = !!subscription?.id;
  const hasPendingChange = !!(subscription?.pending_plan_id || subscription?.pending_billing_cycle);
  const isExpired = subscription?.sub_status === SubscriptionStatus.EXPIRED;
  const isGrace = subscription?.sub_status === SubscriptionStatus.GRACE;

  const expiryDaysRemaining =
    overview?.expiry?.days_remaining !== undefined && overview?.expiry?.days_remaining !== null
      ? Math.max(0, overview.expiry.days_remaining)
      : subscription?.end_date
        ? Math.max(
            0,
            Math.ceil((new Date(subscription.end_date).getTime() - now) / (1000 * 60 * 60 * 24)),
          )
        : null;

  const isExpiringSoon =
    hasSub &&
    (overview?.expiry?.is_expiring_soon ??
      (!!subscription?.renewal_cta && expiryDaysRemaining !== null && expiryDaysRemaining <= 3));

  // Only the most urgent message is shown.
  const banner: 'lapsed' | 'invoice' | 'expiring' | 'pending_change' | null =
    hasSub && (isExpired || isGrace)
      ? 'lapsed'
      : pendingInvoice
        ? 'invoice'
        : isExpiringSoon
          ? 'expiring'
          : hasPendingChange
            ? 'pending_change'
            : null;

  const currentPlanName = subscription?.plan?.name ?? 'current';
  const pendingPlanName =
    overview?.pending_change?.plan?.name ??
    (hasPendingChange && subscription?.pending_plan_id
      ? (plans.find((p) => p.id === subscription.pending_plan_id)?.name ?? 'a new plan')
      : null);
  const pendingCycleLabel =
    overview?.pending_change?.billing_cycle ?? subscription?.pending_billing_cycle ?? null;

  // ── Handlers ───────────────────────────────────────────────────────────────

  const handlePayPendingInvoice = () => {
    if (!pendingInvoice) return;
    void requireProfile(() =>
      payInvoice(pendingInvoice.id, `Invoice ${pendingInvoice.invoice_number}`),
    );
  };

  const handleRenew = () => {
    if (pendingInvoice) {
      handlePayPendingInvoice();
      return;
    }
    // The confirm sheet asks the server what is renewed and for how much;
    // the plan here only names it while that loads.
    const renewPlanId = subscription?.pending_plan_id ?? subscription?.plan?.id;
    setPayTarget({
      plan: plans.find((p) => p.id === renewPlanId) ?? null,
      action: 'renew',
      cycle,
    });
  };

  const handleChangePlan = (planId: string, action: PlanAction) => {
    const plan = plans.find((p) => p.id === planId);
    if (!plan) return;
    if (action === 'renew') {
      setPayTarget({ plan, action: 'renew', cycle });
      return;
    }
    if (isScheduledAction(action)) {
      setScheduleTarget({ plan, action, cycle });
    } else {
      setPayTarget({ plan, action, cycle });
    }
  };

  const confirmSchedule = () => {
    if (!scheduleTarget) return;
    doChangePlan(
      { plan_id: scheduleTarget.plan.id, billing_cycle: scheduleTarget.cycle },
      {
        onSuccess: () => {
          setScheduleTarget(null);
          showToast(
            'Plan change scheduled. It takes effect when your current plan ends.',
            'success',
          );
        },
      },
    );
  };

  // ── Loading / error ────────────────────────────────────────────────────────

  if (isSubLoading || isPlansLoading) {
    return (
      <div className={styles.page}>
        <PageHeader title={PAGE_TITLE} subtitle={PAGE_SUBTITLE} />
        <div className={styles.loader}>
          <Loader2 className={styles.spin} size={32} />
        </div>
      </div>
    );
  }

  if (isSubError || isPlansError) {
    return (
      <div className={styles.page}>
        <PageHeader title={PAGE_TITLE} subtitle={PAGE_SUBTITLE} />
        <ErrorState
          title="Couldn't load your plan"
          onRetry={() => {
            void refetchSub();
            void refetchPlans();
          }}
        />
      </div>
    );
  }

  const renewLabel = subscription?.is_trial ? 'Activate plan' : 'Renew now';
  const scheduleEndDate = subscription?.end_date ? fmtDate(subscription.end_date) : null;

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className={styles.page}>
      <PageHeader title={PAGE_TITLE} subtitle={PAGE_SUBTITLE} />

      {banner === 'lapsed' && (
        <div className={styles.expiryBanner} data-testid="expiry-warning-banner">
          <div className={styles.expiryLeft}>
            <TriangleAlert size={20} className={styles.expiryIcon} />
            <div>
              <span className={styles.expiryTitle}>
                Your <span className={styles.expiryPlanName}>{currentPlanName}</span> plan{' '}
                {isExpired ? 'has expired' : 'has ended and is in its grace period'}
              </span>
              <span className={styles.expiryDesc}>
                {isExpired
                  ? 'Read-only mode is active: creating and editing is paused until you renew.'
                  : 'Renew now to avoid switching to read-only mode.'}
              </span>
            </div>
          </div>
          <Button variant="primary" size="sm" isLoading={isPaying} onClick={handleRenew}>
            {pendingInvoice ? `Pay ${formatRupees(pendingInvoice.total)}` : renewLabel}
          </Button>
        </div>
      )}

      {banner === 'invoice' && pendingInvoice && (
        <div className={styles.expiryBanner} data-testid="pending-invoice-banner">
          <div className={styles.expiryLeft}>
            <CreditCard size={20} className={styles.expiryIcon} />
            <div>
              <span className={styles.expiryTitle}>
                {formatRupees(pendingInvoice.total)} due for {pendingInvoice.plan_name}
              </span>
              <span className={styles.expiryDesc}>
                Invoice {pendingInvoice.invoice_number} · Due {fmtDate(pendingInvoice.due_date)}
              </span>
            </div>
          </div>
          <div className={styles.expiryActions}>
            <Button
              variant="primary"
              size="sm"
              isLoading={isPaying}
              onClick={handlePayPendingInvoice}
            >
              Pay now
            </Button>
          </div>
        </div>
      )}

      {banner === 'expiring' && (
        <div className={styles.expiryBanner} data-testid="expiry-warning-banner">
          <div className={styles.expiryLeft}>
            <TriangleAlert size={20} className={styles.expiryIcon} />
            <div>
              <span className={styles.expiryTitle}>
                Your <span className={styles.expiryPlanName}>{currentPlanName}</span> plan ends{' '}
                {expiryDaysRemaining === 0
                  ? 'today'
                  : expiryDaysRemaining !== null
                    ? `in ${expiryDaysRemaining} day${expiryDaysRemaining === 1 ? '' : 's'}`
                    : 'soon'}
              </span>
              <span className={styles.expiryDesc}>
                {subscription?.end_date && (
                  <>
                    Ends on{' '}
                    <span className={styles.expiryDate}>
                      {fmtDate(subscription.end_date, 'long')}
                    </span>
                    .{' '}
                  </>
                )}
                Renew now to avoid interruption.
              </span>
            </div>
          </div>
          <Button variant="primary" size="sm" isLoading={isPaying} onClick={handleRenew}>
            {renewLabel}
          </Button>
        </div>
      )}

      {banner === 'pending_change' && (
        <div className={styles.pendingBanner} data-testid="pending-change-banner">
          <div className={styles.pendingLeft}>
            <Clock size={16} className={styles.pendingIcon} />
            <div>
              <span className={styles.pendingTitle}>Plan change scheduled</span>
              <span className={styles.pendingDesc}>
                {pendingPlanName ? (
                  <>
                    Switching to <strong>{pendingPlanName}</strong>
                    {pendingCycleLabel && <> ({pendingCycleLabel.toLowerCase()})</>} when your
                    current plan ends.
                  </>
                ) : (
                  pendingCycleLabel && (
                    <>
                      Switching to <strong>{pendingCycleLabel.toLowerCase()}</strong> billing when
                      your current plan ends.
                    </>
                  )
                )}
              </span>
            </div>
          </div>
          <button
            className={styles.pendingCancelBtn}
            onClick={() => doCancelPending()}
            disabled={isCancellingPending}
            aria-label="Cancel pending plan change"
          >
            {isCancellingPending ? <Loader2 size={14} className={styles.spin} /> : <X size={14} />}
            Cancel change
          </button>
        </div>
      )}

      {overview && <CurrentPlanSummary overview={overview} />}

      <PricingSection
        plans={plans}
        activeEmployees={activeEmployees}
        changingPlanId={isScheduling ? (scheduleTarget?.plan.id ?? null) : null}
        onChangePlan={handleChangePlan}
        billingCycle={cycle}
        onCycleChange={setSelectedCycle}
      />

      <PlanChangeSheet
        isOpen={!!payTarget}
        plan={payTarget?.plan ?? null}
        action={payTarget?.action ?? null}
        cycle={payTarget?.cycle ?? cycle}
        onClose={() => setPayTarget(null)}
        onPaid={handlePaid}
      />

      <WarningModal
        isOpen={!!scheduleTarget}
        onClose={() => setScheduleTarget(null)}
        title="Schedule plan change?"
        description={
          <>
            You&apos;ll move to <strong>{scheduleTarget?.plan.name}</strong> (
            {scheduleTarget?.cycle.toLowerCase()} billing) when your current plan ends
            {scheduleEndDate ? ` on ${scheduleEndDate}` : ''}. Nothing is charged today, and you
            keep your current plan until then.
          </>
        }
        actionLabel="Schedule change"
        actionVariant="primary"
        isActionLoading={isScheduling}
        onAction={confirmSchedule}
      />

      {profileModal}

      {successData && (
        <PaymentSuccessModal
          isOpen={!!successData}
          data={successData}
          userEmail={getAuthUser()?.email ?? ''}
          onBackToBilling={() => setSuccessData(null)}
        />
      )}
    </div>
  );
};

export default BillingPlanPage;
