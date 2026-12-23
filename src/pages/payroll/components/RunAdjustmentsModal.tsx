import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Trash2 } from 'lucide-react';
import { toast } from 'react-toastify';

import { Button } from '../../../components/common/Button/Button';
import { Modal } from '../../../components/common/Modal/Modal';
import {
  useAddRunItemAdjustment,
  useDeleteRunItemAdjustment,
  useRunItemAdjustments,
} from '../../../features/payroll/hooks/usePayrollRuns';
import { runAdjustmentSchema } from '../../../features/payroll/validation/payrollSchema';
import { formatINR } from '../../../utils/numberUtils';
import styles from '../PayrollRunDetailPage.module.scss';

import type {
  AdjustmentType,
  PayrollRunItem,
} from '../../../features/payroll/types/payrollConfigTypes';

interface RunAdjustmentsModalProps {
  runId: string;
  item: PayrollRunItem | null;
  /** `changed` is true when adjustments were added or removed, so the employee needs recalculating. */
  onClose: (changed: boolean) => void;
}

export const RunAdjustmentsModal: React.FC<RunAdjustmentsModalProps> = ({
  runId,
  item,
  onClose,
}) => {
  const [changed, setChanged] = useState(false);
  const close = () => {
    onClose(changed);
    setChanged(false);
  };

  return (
    <Modal isOpen={!!item} onClose={close}>
      {item && (
        <AdjustmentsBody
          key={item.id}
          runId={runId}
          item={item}
          onChanged={() => setChanged(true)}
          onDone={close}
        />
      )}
    </Modal>
  );
};

type AdjustmentForm = { adjustment_type: AdjustmentType; amount: number; reason: string };

const AdjustmentsBody: React.FC<{
  runId: string;
  item: PayrollRunItem;
  onChanged: () => void;
  onDone: () => void;
}> = ({ runId, item, onChanged, onDone }) => {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const { data: adjustments = [] } = useRunItemAdjustments(runId, item.id);
  const addAdjustment = useAddRunItemAdjustment(runId, item.id);
  const deleteAdjustment = useDeleteRunItemAdjustment(runId, item.id);

  const { register, handleSubmit, reset } = useForm<AdjustmentForm>({
    resolver: zodResolver(runAdjustmentSchema) as never,
    defaultValues: {
      adjustment_type: 'bonus',
      amount: undefined as unknown as number,
      reason: '',
    },
  });

  const name =
    [item.user?.first_name, item.user?.last_name].filter(Boolean).join(' ') || item.user_id;

  const onAdd = handleSubmit(
    async (data) => {
      try {
        await addAdjustment.mutateAsync({
          adjustment_type: data.adjustment_type,
          amount: data.amount,
          reason: data.reason || undefined,
        });
        onChanged();
        reset({
          adjustment_type: data.adjustment_type,
          amount: undefined as unknown as number,
          reason: '',
        });
      } catch {
        // Mutation hook shows error toast
      }
    },
    (errs) => {
      toast.error(
        errs.amount?.message ||
          errs.reason?.message ||
          errs.adjustment_type?.message ||
          'Enter a positive adjustment amount',
      );
    },
  );

  const onDelete = async (adjustmentId: string) => {
    try {
      await deleteAdjustment.mutateAsync(adjustmentId);
      onChanged();
    } catch {
      // Mutation hook shows error toast
    } finally {
      setConfirmDeleteId(null);
    }
  };

  return (
    <form className={styles.modalBody} onSubmit={onAdd}>
      <h2>Adjustments — {name}</h2>
      <p className={styles.modalHint}>
        Add a one-off bonus or deduction for this month. Net pay is recalculated when you click
        Done.
      </p>
      <div className={styles.fieldRow}>
        <label htmlFor="adj-type">Type</label>
        <select id="adj-type" {...register('adjustment_type')}>
          <option value="bonus">Bonus (+)</option>
          <option value="deduction">Deduction (−)</option>
        </select>
      </div>
      <div className={styles.fieldRow}>
        <label htmlFor="adj-amount">Amount (₹)</label>
        <input
          id="adj-amount"
          type="number"
          min="1"
          {...register('amount', { valueAsNumber: true })}
          placeholder="e.g. 2500"
        />
      </div>
      <div className={styles.fieldRow}>
        <label htmlFor="adj-reason">Reason (optional)</label>
        <input
          id="adj-reason"
          type="text"
          {...register('reason')}
          placeholder="e.g. Diwali bonus"
        />
      </div>
      <Button type="submit" variant="outline" isLoading={addAdjustment.isPending}>
        Add adjustment
      </Button>

      {adjustments.length > 0 && (
        <div className={styles.adjList}>
          {adjustments.map((adj) =>
            confirmDeleteId === adj.id ? (
              <div key={adj.id} className={`${styles.adjRow} ${styles.adjRowConfirm}`}>
                <span>Remove this {adj.adjustment_type}?</span>
                <div className={styles.rowActions}>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setConfirmDeleteId(null)}
                    disabled={deleteAdjustment.isPending}
                  >
                    Keep
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="danger"
                    isLoading={deleteAdjustment.isPending}
                    onClick={() => void onDelete(adj.id)}
                  >
                    Remove
                  </Button>
                </div>
              </div>
            ) : (
              <div key={adj.id} className={styles.adjRow}>
                <div>
                  <strong>{adj.adjustment_type === 'bonus' ? 'Bonus' : 'Deduction'}</strong>:{' '}
                  {formatINR(Number(adj.amount))}
                  {adj.reason ? ` — ${adj.reason}` : ''}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  aria-label={`Remove ${adj.adjustment_type} of ${formatINR(Number(adj.amount))}`}
                  onClick={() => setConfirmDeleteId(adj.id)}
                >
                  <Trash2 size={14} />
                </Button>
              </div>
            ),
          )}
        </div>
      )}

      <div className={styles.modalFooter}>
        <Button type="button" onClick={onDone}>
          Done
        </Button>
      </div>
    </form>
  );
};
