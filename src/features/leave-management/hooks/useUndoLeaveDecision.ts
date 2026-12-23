import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { showToast } from '../../ToastFeature/ShowToast';
import { revertLeaveDecision } from '../api/leaveDecisionApi';

import type { ToastAction } from '../../ToastFeature/ShowToast';

/**
 * Returns `undoAction(ids)` — a toast action that moves just-decided leave
 * requests back to Pending. The decision itself is never delayed; this calls
 * the server's revert endpoint after the fact.
 */
export const useUndoLeaveDecision = () => {
  const queryClient = useQueryClient();

  const undo = useCallback(
    async (ids: string[]) => {
      const results = await Promise.allSettled(ids.map((id) => revertLeaveDecision(id)));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['leaveRequests'] }),
        queryClient.invalidateQueries({ queryKey: ['leaveRequest'] }),
        queryClient.invalidateQueries({ queryKey: ['leaveBalances'] }),
      ]);
      const failed = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
      if (failed.length === 0) {
        showToast(
          ids.length === 1
            ? 'Moved back to pending'
            : `${ids.length} requests moved back to pending`,
          'success',
        );
      } else {
        const reason = (failed[0].reason as { message?: string } | undefined)?.message;
        showToast(reason || "Couldn't undo — the request may have changed", 'error');
      }
    },
    [queryClient],
  );

  const undoAction = useCallback(
    (ids: string[]): ToastAction | undefined =>
      ids.length > 0 ? { label: 'Undo', onClick: () => void undo(ids) } : undefined,
    [undo],
  );

  return { undo, undoAction };
};
