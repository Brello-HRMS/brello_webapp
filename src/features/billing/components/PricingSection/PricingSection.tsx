import React from 'react';
import { Zap, Crown } from 'lucide-react';

import { PlanCard } from '../PlanCard/PlanCard';
import { BillingCycleToggle } from '../BillingCycleToggle/BillingCycleToggle';

import styles from './PricingSection.module.scss';

import type { PlanAction } from '../../utils/planAction';
import type { PlanData, BillingCycle } from '../../types';

const PLAN_ICON_MAP: Record<string, { icon: typeof Zap; iconColor: string }> = {
  standard: { icon: Zap, iconColor: 'var(--color-success-600)' },
  premium: { icon: Crown, iconColor: 'var(--color-primary-purple)' },
};

interface PricingSectionProps {
  plans: PlanData[];
  activeEmployees: number;
  changingPlanId: string | null;
  onChangePlan: (planId: string, action: PlanAction) => void;
  billingCycle: BillingCycle;
  onCycleChange: (cycle: BillingCycle) => void;
}

export const PricingSection: React.FC<PricingSectionProps> = ({
  plans,
  activeEmployees,
  changingPlanId,
  onChangePlan,
  billingCycle,
  onCycleChange,
}) => {
  const maxDiscount = plans.reduce(
    (max, p) => (p.annual_discount_percent > max ? p.annual_discount_percent : max),
    0,
  );

  return (
    <div className={styles.section}>
      <div className={styles.headerBar}>
        <div>
          <h2 className={styles.title}>Plans</h2>
          <p className={styles.subtitle}>
            Prices are per active employee. Annual billing costs less.
          </p>
        </div>

        <BillingCycleToggle
          value={billingCycle}
          onChange={onCycleChange}
          discountPercent={maxDiscount > 0 ? maxDiscount : undefined}
        />
      </div>

      <div className={styles.plansGrid}>
        {plans.map((plan) => {
          const planKey = plan.name?.toLowerCase() || 'standard';
          const iconConfig = PLAN_ICON_MAP[planKey] ?? PLAN_ICON_MAP.standard;
          return (
            <PlanCard
              key={plan.id}
              plan={plan}
              activeEmployees={activeEmployees}
              icon={iconConfig.icon}
              iconColor={iconConfig.iconColor}
              isChanging={changingPlanId === plan.id}
              onChangePlan={onChangePlan}
              billingCycle={billingCycle}
            />
          );
        })}
      </div>
    </div>
  );
};
