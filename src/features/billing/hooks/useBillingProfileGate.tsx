import { useCallback, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { getBillingProfile } from '../api';
import { BillingProfileModal } from '../components/BillingProfileModal/BillingProfileModal';

import { BILLING_PROFILE_KEY } from './index';

import type { BillingProfile } from '../types';

/**
 * Asks for the billing details (they go on the invoice) the first time someone
 * pays, then carries on. If the profile can't be loaded the payment goes ahead.
 */
export const useBillingProfileGate = () => {
  const qc = useQueryClient();
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);

  const requireProfile = useCallback(
    async (next: () => void) => {
      let profile: BillingProfile | undefined;
      try {
        const res = await qc.fetchQuery({
          queryKey: BILLING_PROFILE_KEY,
          queryFn: getBillingProfile,
        });
        profile = res?.data;
      } catch {
        profile = undefined;
      }
      if (profile && !profile.legal_business_name?.trim()) {
        setPendingAction(() => next);
        return;
      }
      next();
    },
    [qc],
  );

  const profileModal = (
    <BillingProfileModal
      isOpen={pendingAction !== null}
      intro="Add your billing details before your first payment. They appear on your invoices."
      submitLabel="Save and continue"
      onClose={() => setPendingAction(null)}
      onSaved={() => {
        const next = pendingAction;
        setPendingAction(null);
        next?.();
      }}
    />
  );

  return { requireProfile, profileModal };
};
