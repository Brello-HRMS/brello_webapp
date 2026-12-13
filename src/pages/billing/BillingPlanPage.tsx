import React, { useState } from 'react';
import { Loader2, Clock, TriangleAlert, X, CreditCard } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import { PageHeader } from '../../components/common/PageHeader/PageHeader';
import { Button } from '../../components/ui/Button/Button';
import { Modal } from '../../components/common/Modal/Modal';
import { CurrentPlanSummary } from '../../features/billing/components/CurrentPlanSummary/CurrentPlanSummary';
import { PricingSection } from '../../features/billing/components/PricingSection/PricingSection';
import {
  useSubscription,
  useOrgPlans,
  useChangePlan,
  useCancelPendingChange,
} from '../../features/billing/hooks';
import { showToast } from '../../features/ToastFeature/ShowToast';
import { BillingCycle, SubscriptionStatus } from '../../features/billing/types';

import styles from './BillingPlanPage.module.scss';

const BillingPlanPage: React.FC = () => {
  const navigate = useNavigate();
  const [selectedCycle, setSelectedCycle] = useState<BillingCycle | null>(null);
  const [changingPlanId, setChangingPlanId] = useState<string | null>(null);
  const [pendingDowngradeTarget, setPendingDowngradeTarget] = useState<{
    planId: string;
    planName: string;
    cta: string;
  } | null>(null);
  const [now] = useState(Date.now);

  const { data: subscriptionRes, isLoading: isSubLoading } = useSubscription();
  const overview = subscriptionRes?.data;
  const subscription = overview?.subscription;
  const cycle = selectedCycle ?? subscription?.billing_cycle ?? BillingCycle.MONTHLY;

  const { data: plansRes, isLoading: isPlansLoading } = useOrgPlans(cycle);

  const { mutate: doChangePlan } = useChangePlan();
  const { mutate: doCancelPending, isPending: isCancellingPending } = useCancelPendingChange();

  const plans = plansRes?.data?.plans ?? [];
  const pendingInvoice = overview?.pending_invoice ?? null;

  const hasSub = !!subscription?.id;
  const hasPendingChange = !!(subscription?.pending_plan_id || subscription?.pending_billing_cycle);

  const expiryDaysRemaining =
    overview?.expiry?.days_remaining !== undefined && overview?.expiry?.days_remaining !== null
      ? Math.max(0, overview.expiry.days_remaining)
      : subscription?.end_date
        ? Math.max(
            0,
            Math.ceil((new Date(subscription.end_date).getTime() - now) / (1000 * 60 * 60 * 24)),
          )
        : null;

  const isExpiredOrGrace =
    subscription?.sub_status === SubscriptionStatus.EXPIRED ||
    subscription?.sub_status === SubscriptionStatus.GRACE;

  const showExpiryBanner =
    hasSub &&
    (isExpiredOrGrace ||
      (overview?.expiry?.is_expiring_soon ??
        (!!subscription?.renewal_cta && expiryDaysRemaining !== null && expiryDaysRemaining <= 3)));

  const formattedExpiryDate = subscription?.end_date
    ? new Date(subscription.end_date).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : null;

  const pendingPlanName =
    overview?.pending_change?.plan?.name ??
    (hasPendingChange && subscription?.pending_plan_id
      ? (plans.find((p) => p.id === subscription.pending_plan_id)?.name ?? 'a new plan')
      : null);

  const pendingCycleLabel =
    overview?.pending_change?.billing_cycle ?? subscription?.pending_billing_cycle ?? null;

  // ── Handlers ───────────────────────────────────────────────────────────────

  const executePlanChange = (planId: string) => {
    setChangingPlanId(planId);
    doChangePlan(
      { plan_id: planId, billing_cycle: cycle },
      {
        onSuccess: (res) => {
          setPendingDowngradeTarget(null);
          if (res.data.applied === 'immediate') {
            if (res.data.invoice && Number(res.data.invoice.total) <= 0) {
              showToast('Plan updated and activated!', 'success');
              return;
            }
            showToast(
              'Plan selected! An invoice has been generated — please pay to activate.',
              'success',
            );
            navigate(
              res.data.invoice?.id
                ? `/billing/invoice?id=${res.data.invoice.id}`
                : '/billing/invoice',
            );
          } else {
            showToast('Plan change scheduled. It will take effect at your next cycle.', 'success');
          }
        },
        onSettled: () => setChangingPlanId(null),
      },
    );
  };

  const handleChangePlan = (planId: string, cta: string) => {
    if (cta === 'Downgrade Next Cycle' || cta === 'Switch to Monthly') {
      const target = plans.find((p) => p.id === planId);
      setPendingDowngradeTarget({
        planId,
        planName: target?.name ?? 'this plan',
        cta,
      });
      return;
    }
    executePlanChange(planId);
  };

  // ── Loading ────────────────────────────────────────────────────────────────

  if (isSubLoading || isPlansLoading) {
    return (
      <div className={styles.page}>
        <PageHeader
          title="Plan & Subscription"
          subtitle="Manage your subscription, seats, and plan tiers."
        />
        <div className={styles.loader}>
          <Loader2 className={styles.spin} size={32} />
        </div>
      </div>
    );
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className={styles.page}>
      <PageHeader
        title="Plan & Subscription"
        subtitle="Manage your subscription, seats, and plan tiers."
      />

      {/* ── Pending invoice callout ─────────────────────────────────────────── */}
      {pendingInvoice && (
        <div className={styles.expiryBanner} data-testid="pending-invoice-banner">
          <div className={styles.expiryLeft}>
            <CreditCard size={20} className={styles.expiryIcon} />
            <div>
              <span className={styles.expiryTitle}>
                Pending Invoice{' '}
                <span className={styles.expiryPlanName}>{pendingInvoice.invoice_number}</span> (
                {pendingInvoice.plan_name})
              </span>
              <span className={styles.expiryDesc}>
                Amount due: <strong>₹{Number(pendingInvoice.total).toFixed(2)}</strong> · Due{' '}
                {new Date(pendingInvoice.due_date).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}{' '}
                · Status: <strong>{pendingInvoice.invoice_status}</strong>
              </span>
            </div>
          </div>
          <div className={styles.expiryActions}>
            <Button
              variant="primary"
              size="sm"
              onClick={() => navigate(`/billing/invoice?id=${pendingInvoice.id}`)}
            >
              Pay Invoice
            </Button>
          </div>
        </div>
      )}

      {/* ── Expiry warning banner ──────────────────────────────────────────── */}
      {showExpiryBanner && (
        <div className={styles.expiryBanner} data-testid="expiry-warning-banner">
          <div className={styles.expiryLeft}>
            <TriangleAlert size={20} className={styles.expiryIcon} />
            <div>
              <span className={styles.expiryTitle}>
                {subscription?.sub_status === SubscriptionStatus.EXPIRED ? (
                  <>
                    Your{' '}
                    <span className={styles.expiryPlanName}>
                      {subscription?.plan?.name ?? 'current'}
                    </span>{' '}
                    Plan has expired!
                  </>
                ) : subscription?.sub_status === SubscriptionStatus.GRACE ? (
                  <>
                    Your{' '}
                    <span className={styles.expiryPlanName}>
                      {subscription?.plan?.name ?? 'current'}
                    </span>{' '}
                    Plan is in grace period!
                  </>
                ) : (
                  <>
                    Your{' '}
                    <span className={styles.expiryPlanName}>
                      {subscription?.plan?.name ?? 'current'}
                    </span>{' '}
                    Plan is going to expire!
                  </>
                )}
              </span>
              <span className={styles.expiryDesc}>
                {subscription?.sub_status === SubscriptionStatus.EXPIRED
                  ? 'All create and update actions are paused in read-only mode. Renew or pay your invoice to restore full access.'
                  : expiryDaysRemaining !== null && (
                      <>
                        Your current plan will expire in{' '}
                        <strong className={styles.expiryDays}>
                          {String(expiryDaysRemaining).padStart(2, '0')} days
                        </strong>{' '}
                        {formattedExpiryDate && (
                          <>
                            on <span className={styles.expiryDate}>{formattedExpiryDate}</span>
                          </>
                        )}
                        . Renew now to avoid interruption.
                      </>
                    )}
              </span>
            </div>
          </div>
          <Button
            variant="primary"
            size="sm"
            disabled={!!changingPlanId}
            isLoading={!!changingPlanId}
            onClick={() => {
              if (pendingInvoice) {
                navigate(`/billing/invoice?id=${pendingInvoice.id}`);
              } else if (subscription?.pending_plan_id || subscription?.plan?.id) {
                executePlanChange(
                  (subscription.pending_plan_id ?? subscription.plan!.id) as string,
                );
              } else {
                navigate('/billing/invoice');
              }
            }}
          >
            {subscription?.renewal_cta ?? 'Renew Now'}
          </Button>
        </div>
      )}

      {/* ── Pending plan-change banner ─────────────────────────────────────── */}
      {hasPendingChange && (
        <div className={styles.pendingBanner} data-testid="pending-change-banner">
          <div className={styles.pendingLeft}>
            <Clock size={16} className={styles.pendingIcon} />
            <div>
              <span className={styles.pendingTitle}>Plan change scheduled</span>
              <span className={styles.pendingDesc}>
                {pendingPlanName && (
                  <>
                    Switching to <strong>{pendingPlanName}</strong>
                    {pendingCycleLabel && <> ({pendingCycleLabel})</>} when your current plan ends.
                  </>
                )}
                {!pendingPlanName && pendingCycleLabel && (
                  <>
                    Switching to <strong>{pendingCycleLabel}</strong> billing when your current plan
                    ends.
                  </>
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
        activeEmployees={overview?.employee_billing?.active_employees ?? 0}
        changingPlanId={changingPlanId}
        onChangePlan={handleChangePlan}
        billingCycle={cycle}
        onCycleChange={setSelectedCycle}
      />

      {/* ── Downgrade confirmation modal ───────────────────────────────────── */}
      <Modal isOpen={!!pendingDowngradeTarget} onClose={() => setPendingDowngradeTarget(null)}>
        <div className={styles.cancelModalContent}>
          <div className={styles.cancelIconWrap}>
            <Clock size={32} className={styles.pendingIcon} />
          </div>
          <h3 className={styles.cancelTitle}>Schedule Plan Change?</h3>
          <p className={styles.cancelDesc}>
            You are scheduling a change to <strong>{pendingDowngradeTarget?.planName}</strong> (
            {cycle}). Your current plan will remain active until its expiry date.
          </p>
          <div className={styles.cancelActions}>
            <Button
              variant="outline"
              onClick={() => setPendingDowngradeTarget(null)}
              disabled={!!changingPlanId}
            >
              Keep Current Plan
            </Button>
            <Button
              variant="primary"
              isLoading={!!changingPlanId}
              onClick={() =>
                pendingDowngradeTarget && executePlanChange(pendingDowngradeTarget.planId)
              }
            >
              Confirm Schedule
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default BillingPlanPage;
