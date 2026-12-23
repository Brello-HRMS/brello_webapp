import type { PlanData } from '../types';

/** What clicking a plan card does. Mapped once from the server's `cta` label. */
export type PlanAction =
  | 'current'
  | 'scheduled'
  | 'upgrade'
  | 'downgrade'
  | 'switch_to_annual'
  | 'switch_to_monthly'
  | 'renew'
  | 'choose';

const CTA_TO_ACTION: Record<string, PlanAction> = {
  'Current Plan': 'current',
  Scheduled: 'scheduled',
  'Upgrade Now': 'upgrade',
  'Downgrade Next Cycle': 'downgrade',
  'Switch to Annual': 'switch_to_annual',
  'Switch to Monthly': 'switch_to_monthly',
  'Renew Plan': 'renew',
  'Choose Plan': 'choose',
};

export const getPlanAction = (plan: Pick<PlanData, 'cta' | 'is_pending'>): PlanAction => {
  if (plan.is_pending) return 'scheduled';
  return CTA_TO_ACTION[plan.cta] ?? 'choose';
};

export const PLAN_ACTION_LABEL: Record<PlanAction, string> = {
  current: 'Current plan',
  scheduled: 'Scheduled',
  upgrade: 'Upgrade',
  downgrade: 'Downgrade next cycle',
  switch_to_annual: 'Switch to annual',
  switch_to_monthly: 'Switch to monthly',
  renew: 'Renew plan',
  choose: 'Choose plan',
};

/** No action possible from the card. */
export const isInactiveAction = (action: PlanAction) =>
  action === 'current' || action === 'scheduled';

/**
 * Downgrades and annual → monthly switches are deferred to the next renewal by
 * the server and are never charged now. Everything else generates an invoice
 * that must be paid immediately.
 */
export const isScheduledAction = (action: PlanAction) =>
  action === 'downgrade' || action === 'switch_to_monthly';
