import React from 'react';
import { Check, type LucideIcon } from 'lucide-react';

import { Button } from '../../../../components/common/Button/Button';
import { BillingCycle } from '../../types';
import { formatRupees } from '../../utils/format';
import { getPlanAction, isInactiveAction, PLAN_ACTION_LABEL } from '../../utils/planAction';

import styles from './PlanCard.module.scss';

import type { PlanAction } from '../../utils/planAction';
import type { PlanData } from '../../types';

const ACTION_VARIANT: Record<PlanAction, 'primary' | 'secondary' | 'outline'> = {
  current: 'secondary',
  scheduled: 'secondary',
  upgrade: 'primary',
  renew: 'primary',
  choose: 'primary',
  switch_to_annual: 'outline',
  downgrade: 'outline',
  switch_to_monthly: 'outline',
};

interface PlanCardProps {
  plan: PlanData;
  activeEmployees?: number;
  icon: LucideIcon;
  iconColor: string;
  isChanging: boolean;
  onChangePlan: (planId: string, action: PlanAction) => void;
  billingCycle: BillingCycle;
}

export const PlanCard: React.FC<PlanCardProps> = ({
  plan,
  activeEmployees,
  icon: Icon,
  iconColor,
  isChanging,
  onChangePlan,
  billingCycle,
}) => {
  const isYearly = billingCycle === BillingCycle.ANNUAL;
  const isCurrentPlan = plan.is_current && plan.is_current_cycle;
  const action = getPlanAction(plan);
  const isDisabled = isInactiveAction(action);

  // Always show a per-month figure so plans and cycles compare at a glance.
  const monthlyPrice = isYearly
    ? Math.round((plan.price_per_employee_annual / 12) * 100) / 100
    : plan.price_per_employee_monthly;
  const est = isYearly ? plan.estimated_total_annual : plan.estimated_total_monthly;
  const annualSaving = Math.max(
    0,
    Number(plan.estimated_total_monthly.total) * 12 - Number(plan.estimated_total_annual.total),
  );

  return (
    <div className={`${styles.card} ${isCurrentPlan ? styles.current : ''}`}>
      <div className={styles.body}>
        <div className={styles.headerRow}>
          <div className={styles.header}>
            <span className={styles.iconBadge}>
              <Icon size={18} color={iconColor} />
            </span>
            <h3 className={styles.planName}>{plan.name}</h3>
          </div>
          {isCurrentPlan && <span className={styles.currentTag}>Active</span>}
        </div>

        <p className={styles.description}>{plan.description}</p>

        <div className={styles.priceBox}>
          <div className={styles.pricing}>
            <span className={styles.price}>{formatRupees(monthlyPrice)}</span>
            <span className={styles.priceSuffix}>
              / employee / mo{isYearly ? ', billed annually' : ''}
            </span>
          </div>
          <span className={styles.estimateNote}>
            Est. {formatRupees(est.total)} per {isYearly ? 'year' : 'month'} incl. GST
            {activeEmployees !== undefined ? ` for ${activeEmployees} employees` : ''}
          </span>
        </div>

        {plan.is_pending ? (
          <div className={styles.trialBadge}>Scheduled for next cycle</div>
        ) : isYearly && annualSaving > 0 ? (
          <div className={styles.trialBadge}>Save {formatRupees(annualSaving)} a year</div>
        ) : null}

        <Button
          variant={ACTION_VARIANT[action]}
          isLoading={isChanging}
          disabled={isDisabled || isChanging}
          onClick={() => !isDisabled && onChangePlan(plan.id, action)}
          className={styles.actionBtn}
        >
          {PLAN_ACTION_LABEL[action]}
        </Button>

        <ul className={styles.featureList}>
          {plan.feature?.map((feature) => (
            <li key={feature} className={styles.featureItem}>
              <Check size={14} className={styles.checkIcon} />
              <span>{feature}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};
