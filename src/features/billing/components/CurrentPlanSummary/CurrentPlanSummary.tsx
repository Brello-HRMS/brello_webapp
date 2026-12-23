import React from 'react';
import { Sparkles } from 'lucide-react';

import { BillingCycle, SubscriptionStatus } from '../../types';

import styles from './CurrentPlanSummary.module.scss';

import type { SubscriptionOverviewData } from '../../types';

interface CurrentPlanSummaryProps {
  overview: SubscriptionOverviewData;
}

const getStatusBadgeClass = (status: string | null) => {
  if (status === SubscriptionStatus.EXPIRED) return styles.statusExpired;
  if (status === SubscriptionStatus.GRACE) return styles.statusGrace;
  if (status === SubscriptionStatus.TRIAL) return styles.statusTrial;
  return styles.statusActive;
};

export const CurrentPlanSummary: React.FC<CurrentPlanSummaryProps> = ({ overview }) => {
  const { subscription, employee_billing, trial } = overview;

  const expirySource = subscription.end_date ?? subscription.next_renewal_date;
  const formattedExpiryDate = expirySource
    ? new Date(expirySource).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '-';

  const cycleUnit = subscription.billing_cycle === BillingCycle.ANNUAL ? 'year' : 'month';
  const clampedTrialDays = trial.days_remaining !== null ? Math.max(0, trial.days_remaining) : null;

  const isExpired = subscription.sub_status === SubscriptionStatus.EXPIRED;

  // Expired / grace / expiring messages live in the page banner; here we only
  // describe the plan so the same warning isn't shown twice.
  let subtitle = 'Per-employee billing, renewed manually.';
  if (trial.is_trial && clampedTrialDays !== null) {
    subtitle =
      clampedTrialDays === 0
        ? 'Trial ends today'
        : `${clampedTrialDays} day${clampedTrialDays === 1 ? '' : 's'} left in trial`;
  }

  return (
    <div className={styles.card}>
      <div className={styles.topRow}>
        <div className={styles.planInfo}>
          <div className={styles.iconWrap}>
            <Sparkles size={20} />
          </div>
          <div className={styles.planText}>
            <div className={styles.titleLine}>
              <h2 className={styles.planName}>{subscription.plan?.name ?? 'No active plan'}</h2>
              <span
                className={`${styles.statusPill} ${getStatusBadgeClass(subscription.sub_status)}`}
              >
                {subscription.sub_status ?? 'Inactive'}
              </span>
            </div>
            <p className={styles.planDesc}>{subtitle}</p>
          </div>
        </div>
      </div>

      <div className={styles.statsGrid}>
        <div className={styles.statItem}>
          <span className={styles.statLabel}>Billing cycle</span>
          <span className={styles.statValue}>{subscription.billing_cycle ?? '-'}</span>
          <span className={styles.statSub}>Per employee</span>
        </div>

        <div className={styles.statItem}>
          <span className={styles.statLabel}>{isExpired ? 'Ended on' : 'Ends on'}</span>
          <span className={styles.statValue}>{formattedExpiryDate}</span>
          <span className={styles.statSub}>Manual renewal</span>
        </div>

        <div className={styles.statItem}>
          <span className={styles.statLabel}>Active employees</span>
          <span className={styles.statValue}>{employee_billing.active_employees}</span>
          <span className={styles.statSub}>
            ₹{employee_billing.price_per_employee} / {cycleUnit}
          </span>
        </div>

        <div className={styles.statItem}>
          <span className={styles.statLabel}>Estimated cost</span>
          <span className={`${styles.statValue} ${styles.highlight}`}>
            ₹{employee_billing.estimated_total.toFixed(2)}
          </span>
          <span className={styles.statSub}>Includes {employee_billing.gst_rate}% GST</span>
        </div>
      </div>
    </div>
  );
};
