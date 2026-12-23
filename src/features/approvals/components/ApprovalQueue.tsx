import { Check, CheckCheck, PartyPopper, X } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';

import { Button } from '../../../components/common/Button/Button';
import { DataTable } from '../../../components/common/DataTable';
import { Dialog } from '../../../components/common/Dialog/Dialog';
import { ErrorState } from '../../../components/common/ErrorState/ErrorState';
import { showToast } from '../../ToastFeature/ShowToast';
import { getErrorMessage, useApprovalActions, validateReason } from '../hooks/useApprovalActions';
import { summarizeBulkApprove } from '../utils/summarizeBulkApprove';

import styles from './ApprovalQueue.module.scss';

import type { ColumnDef } from '@tanstack/react-table';
import type { ApprovalQueueState, ApprovalTabKey } from '../types';

export interface ApprovalNoun {
  one: string;
  many: string;
}

interface ApprovalQueueProps<T extends { id: string }> {
  tab: ApprovalTabKey;
  queue: ApprovalQueueState<T>;
  columns: ColumnDef<T, unknown>[];
  noun: ApprovalNoun;
  /** Who/what the row is about, used in the reject dialog, e.g. "Asha Rao". */
  describe: (item: T) => string;
  /** Opens the source module's details view, when it has one. */
  onOpen?: (item: T) => void;
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function ApprovalQueue<T extends { id: string }>({
  tab,
  queue,
  columns,
  noun,
  describe,
  onOpen,
}: ApprovalQueueProps<T>) {
  const { approve, reject, undo, isApproving, isRejecting, reasonRule } = useApprovalActions(tab);
  const [rowSelection, setRowSelection] = useState<Record<string, boolean>>({});
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());
  const [rejectTarget, setRejectTarget] = useState<T | null>(null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);
  const lastClickTarget = useRef<EventTarget | null>(null);

  // Ignore selection that points at rows that are no longer pending.
  const selectedIds = useMemo(() => {
    const live = new Set(queue.items.map((i) => i.id));
    return Object.keys(rowSelection).filter((id) => rowSelection[id] && live.has(id));
  }, [rowSelection, queue.items]);

  const markBusy = (ids: string[], busy: boolean) =>
    setBusyIds((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => (busy ? next.add(id) : next.delete(id)));
      return next;
    });

  /** Toast action that puts just-decided rows back to pending (when the queue supports it). */
  const undoAction = (ids: string[]) =>
    undo && ids.length > 0
      ? {
          label: 'Undo',
          onClick: () => {
            void undo(ids).then(({ succeeded, failed }) => {
              if (failed.length === 0) {
                showToast(
                  succeeded.length === 1
                    ? 'Moved back to pending'
                    : `${succeeded.length} ${noun.many} moved back to pending`,
                  'success',
                );
              } else {
                showToast(failed[0].message || "Couldn't undo", 'error');
              }
            });
          },
        }
      : undefined;

  const runApprove = async (ids: string[]) => {
    markBusy(ids, true);
    try {
      const result = await approve(ids);
      const { message, severity } = summarizeBulkApprove(result, noun);
      showToast(message, severity, undoAction(result.succeeded));
      setRowSelection((prev) => {
        const next = { ...prev };
        result.succeeded.forEach((id) => delete next[id]);
        return next;
      });
    } finally {
      markBusy(ids, false);
    }
  };

  const openReject = (item: T) => {
    setRejectTarget(item);
    setReason('');
    setReasonError(null);
  };

  const closeReject = () => {
    if (isRejecting) return;
    setRejectTarget(null);
  };

  const confirmReject = async () => {
    if (!rejectTarget) return;
    const error = validateReason(reason, reasonRule);
    if (error) {
      setReasonError(error);
      return;
    }
    const { id } = rejectTarget;
    try {
      await reject({ id, reason });
      showToast(`${capitalize(noun.one)} rejected`, 'success', undoAction([id]));
      setRejectTarget(null);
      setRowSelection((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    } catch (err) {
      showToast(getErrorMessage(err, `Couldn't reject this ${noun.one}`), 'error');
    }
  };

  const tableColumns = useMemo<ColumnDef<T, unknown>[]>(
    () => [
      ...columns,
      {
        id: 'actions',
        header: () => <span className={styles.srOnly}>Actions</span>,
        size: 200,
        enableHiding: false,
        cell: ({ row }) => {
          const item = row.original;
          const approving = busyIds.has(item.id);
          const busy = approving || (isRejecting && rejectTarget?.id === item.id);
          return (
            <div className={styles.rowActions} data-row-action>
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => openReject(item)}
                aria-label={`Reject ${describe(item)}`}
              >
                <X size={14} aria-hidden />
                Reject
              </Button>
              <Button
                size="sm"
                variant="primary"
                disabled={busy}
                isLoading={approving}
                onClick={() => void runApprove([item.id])}
                aria-label={`Approve ${describe(item)}`}
              >
                <Check size={14} aria-hidden />
                Approve
              </Button>
            </div>
          );
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- handlers only read state via setters
    [columns, busyIds, rejectTarget, isRejecting, describe],
  );

  if (queue.isError) {
    return (
      <ErrorState
        title={`Couldn't load ${noun.many}`}
        description="Check your connection and try again."
        onRetry={queue.refetch}
      />
    );
  }

  const handleRowClick = onOpen
    ? (item: T) => {
        const target = lastClickTarget.current as HTMLElement | null;
        // Checkbox and action-button clicks bubble to the row; don't open details for them.
        if (target?.closest?.('input, button, label, [data-row-action]')) return;
        onOpen(item);
      }
    : undefined;

  return (
    <div className={styles.queue}>
      {selectedIds.length > 0 && (
        <div className={styles.bulkBar} role="region" aria-label="Bulk actions">
          <span className={styles.bulkCount}>{selectedIds.length} selected</span>
          <div className={styles.bulkActions}>
            <Button size="sm" variant="ghost" onClick={() => setRowSelection({})}>
              Clear
            </Button>
            <Button
              size="sm"
              variant="primary"
              isLoading={isApproving && selectedIds.some((id) => busyIds.has(id))}
              disabled={isApproving}
              onClick={() => void runApprove(selectedIds)}
            >
              <CheckCheck size={14} aria-hidden />
              Approve selected
            </Button>
          </div>
        </div>
      )}

      <div
        onClickCapture={(e) => {
          lastClickTarget.current = e.target;
        }}
      >
        <DataTable
          columns={tableColumns}
          data={queue.items}
          rowIdField="id"
          isLoading={queue.isLoading}
          enableRowSelection
          rowSelection={rowSelection}
          onRowSelectionChange={setRowSelection}
          onRowClick={handleRowClick}
          emptyMessage={
            <div className={styles.empty}>
              <PartyPopper size={28} className={styles.emptyIcon} aria-hidden />
              <p className={styles.emptyTitle}>All caught up</p>
              <p className={styles.emptyText}>No {noun.many} waiting for approval.</p>
            </div>
          }
        />
      </div>

      {queue.total > queue.items.length && (
        <p className={styles.more}>
          Showing the first {queue.items.length} of {queue.total}. Approve these to see the rest.
        </p>
      )}

      <Dialog
        open={!!rejectTarget}
        onClose={closeReject}
        title={`Reject ${noun.one}`}
        description={rejectTarget ? describe(rejectTarget) : undefined}
        actions={
          <>
            <Button variant="ghost" onClick={closeReject} disabled={isRejecting}>
              Cancel
            </Button>
            <Button variant="danger" onClick={() => void confirmReject()} isLoading={isRejecting}>
              Reject
            </Button>
          </>
        }
      >
        <label className={styles.reasonLabel} htmlFor="approval-reject-reason">
          Reason {reasonRule.required ? '' : '(optional)'}
        </label>
        <textarea
          id="approval-reject-reason"
          className={styles.reasonInput}
          rows={4}
          maxLength={reasonRule.maxLength}
          value={reason}
          placeholder="The employee will see this"
          aria-invalid={!!reasonError}
          aria-describedby={reasonError ? 'approval-reject-error' : undefined}
          onChange={(e) => {
            setReason(e.target.value);
            if (reasonError) setReasonError(null);
          }}
        />
        {reasonError && (
          <p id="approval-reject-error" className={styles.reasonError} role="alert">
            {reasonError}
          </p>
        )}
      </Dialog>
    </div>
  );
}
