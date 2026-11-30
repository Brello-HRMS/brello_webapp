import React, { useState } from 'react';
import { Check, type LucideIcon } from 'lucide-react';

import { Button } from '../../../../components/ui/Button/Button';

import styles from './PlanCard.module.scss';

import type { PlanData, PlanCta, BillingCycle } from '../../types';

const CTA_VARIANT: Record<PlanCta, 'primary' | 'secondary' | 'outline'> = {
  'Current Plan': 'secondary',
  'Upgrade Now': 'primary',
  'Downgrade Next Cycle': 'outline',
  'Switch to Annual': 'outline',
  'Switch to Monthly': 'outline',
  'Renew Plan': 'primary',
  Scheduled: 'secondary',
  'Choose Plan': 'primary',
};

interface PlanCardProps {
  plan: PlanData;
  activeEmployees?: number;
  icon: LucideIcon;
  iconColor: string;
  isChanging: boolean;
  onChangePlan: (planId: string, cta: string) => void;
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
  const [isHovered, setIsHovered] = useState(false);
  const isYearly = billingCycle === 'Annual';
  const isCurrentPlan = plan.is_current && plan.is_current_cycle;
  const cta = plan.cta as PlanCta;
  const isDisabled = cta === 'Current Plan' || cta === 'Scheduled';
  const variant = CTA_VARIANT[cta] ?? 'primary';

  const unitPrice = isYearly ? plan.price_per_employee_annual : plan.price_per_employee_monthly;
  const est = isYearly ? plan.estimated_total_annual : plan.estimated_total_monthly;

  return (
    <div
      className={`${styles.card} ${isHovered && !isDisabled ? styles.hovered : ''} ${isCurrentPlan ? styles.current : ''}`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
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
            <span className={styles.price}>₹{unitPrice}</span>
            <span className={styles.priceSuffix}>/ employee / {isYearly ? 'yr' : 'mo'}</span>
          </div>
          <span className={styles.estimateNote}>
            Est. ₹{Number(est.total).toFixed(2)} incl. GST
            {activeEmployees !== undefined ? ` for ${activeEmployees} employees` : ''}
          </span>
        </div>

        {plan.is_pending ? (
          <div className={styles.trialBadge}>Scheduled for next cycle</div>
        ) : isYearly && plan.annual_discount_percent > 0 ? (
          <div className={styles.trialBadge}>Save {plan.annual_discount_percent}% annually</div>
        ) : null}

        <Button
          variant={isHovered && !isDisabled ? 'primary' : variant}
          isLoading={isChanging}
          disabled={isDisabled || isChanging}
          onClick={() => !isDisabled && onChangePlan(plan.id, cta)}
          className={styles.actionBtn}
        >
          {cta}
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
