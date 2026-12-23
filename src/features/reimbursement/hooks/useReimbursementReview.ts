import { useCallback, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import * as api from '../api/reimbursementApi';
import { ReimbursementStatus } from '../types/reimbursementTypes';
import { showToast } from '../../ToastFeature/ShowToast';

import type { Reimbursement } from '../types/reimbursementTypes';

type Action = 'approve' | 'reject' | 'markPaid';

const PAST: Record<Action, string> = {
  approve: 'approved',
  reject: 'rejected',
  markPaid: 'marked as paid',
};

const describe = (items: Reimbursement[]) =>
  items.length === 1 ? `"${items[0].title}"` : `${items.length} claims`;

/**
 * Approve / reject / mark paid one or many claims. Bulk runs the single-item
 * API for each claim and shows one summary toast.
 */
export const useReimbursementReview = () => {
  const queryClient = useQueryClient();
  const [pending, setPending] = useState<Action | null>(null);

  const undoDecision = useCallback(
    async (items: Reimbursement[]) => {
      const results = await Promise.allSettled(
        items.map((r) => api.revertReimbursementDecision(r.id)),
      );
      await queryClient.invalidateQueries({ queryKey: ['reimbursements'] });
      const failed = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
      if (failed.length === 0) {
        showToast(`${describe(items)} moved back to pending`, 'success');
      } else {
        const reason = (failed[0].reason as { message?: string } | undefined)?.message;
        showToast(reason || "Couldn't undo — the claim may have changed", 'error');
      }
    },
    [queryClient],
  );

  const run = useCallback(
    async (action: Action, items: Reimbursement[], reason?: string) => {
      if (items.length === 0) return { succeeded: 0, failed: 0 };
      setPending(action);
      const results = await Promise.allSettled(
        items.map((r) => {
          if (action === 'markPaid') return api.markReimbursementPaid(r.id);
          return api.updateReimbursementStatus(r.id, {
            status:
              action === 'approve' ? ReimbursementStatus.APPROVED : ReimbursementStatus.REJECTED,
            ...(action === 'reject' ? { rejection_reason: reason } : {}),
          });
        }),
      );
      setPending(null);
      await queryClient.invalidateQueries({ queryKey: ['reimbursements'] });

      const failed = results.filter((r) => r.status === 'rejected').length;
      const succeeded = results.length - failed;
      const decided = items.filter((_, i) => results[i].status === 'fulfilled');
      // Approve / reject already happened on the server; Undo puts them back to
      // Pending (allowed for 2 minutes, before payout).
      const undo =
        action !== 'markPaid' && decided.length > 0
          ? { label: 'Undo', onClick: () => void undoDecision(decided) }
          : undefined;
      if (failed === 0) {
        showToast(`${describe(items)} ${PAST[action]}`, 'success', undo);
      } else if (succeeded === 0) {
        showToast(
          `Couldn't update ${describe(items)}. It may have changed — refresh and try again.`,
          'error',
        );
      } else {
        showToast(`${succeeded} ${PAST[action]}, ${failed} couldn't be updated`, 'warning', undo);
      }
      return { succeeded, failed };
    },
    [queryClient, undoDecision],
  );

  const approve = useCallback((items: Reimbursement[]) => run('approve', items), [run]);
  const reject = useCallback(
    (items: Reimbursement[], reason: string) => run('reject', items, reason),
    [run],
  );
  const markPaid = useCallback((items: Reimbursement[]) => run('markPaid', items), [run]);

  return {
    approve,
    reject,
    markPaid,
    pendingAction: pending,
    isWorking: pending !== null,
  };
};
