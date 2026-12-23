import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Edit2, Check, X } from 'lucide-react';
import { z } from 'zod';

import { Dialog } from '../../../components/common/Dialog/Dialog';
import { useUpdateLeaveBalance } from '../../../hooks/useLeaveBalances';
import styles from '../styles/EmployeeBalanceModal.module.scss';
import { formatDays } from '../utils/formatDays';

import type { BalanceView, ListBalanceItem } from '../../../api/leaveBalances';

const allocatedDaysSchema = z.object({
  allocated_days: z
    .number({ message: 'Enter a valid number' })
    .min(0, 'Allocated days cannot be negative')
    .max(365, 'Allocated days cannot exceed 365'),
});

type AllocatedDaysFormData = z.infer<typeof allocatedDaysSchema>;

interface EmployeeBalanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  employee: ListBalanceItem | null;
}

export const EmployeeBalanceModal: React.FC<EmployeeBalanceModalProps> = ({
  isOpen,
  onClose,
  employee,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [reason] = useState('Administrative update');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AllocatedDaysFormData>({
    resolver: zodResolver(allocatedDaysSchema),
    defaultValues: { allocated_days: 0 },
  });

  const { mutate: updateBalance, isPending } = useUpdateLeaveBalance();

  if (!employee) return null;

  const handleUpdate = (balanceId: string) =>
    handleSubmit((data) => {
      updateBalance(
        { id: balanceId, data: { allocated_days: data.allocated_days, reason } },
        {
          onSuccess: () => setEditingId(null),
        },
      );
    })();

  const getLeaveTypeCode = (b: BalanceView) => {
    if (b.leave_type_code) return b.leave_type_code;
    return b.leave_type_name
      .split(' ')
      .map((w: string) => w[0])
      .join('')
      .toUpperCase();
  };

  return (
    <Dialog title="Leave balance" open={isOpen} onClose={onClose} maxWidth="500px" position="right">
      <div className={styles.modalContent}>
        <div className={styles.empProfileCard}>
          <img
            src={
              employee.employee_avatar_url ||
              `https://ui-avatars.com/api/?name=${encodeURIComponent(employee.employee_name)}&background=random`
            }
            alt={employee.employee_name}
            className={styles.largeAvatar}
          />
          <div className={styles.profileInfo}>
            <span className={styles.name}>{employee.employee_name}</span>
            <span className={styles.role}>
              {employee.designation_name || 'Designation not set'}
            </span>
            <span className={styles.deptBadge}>{employee.department_name || 'N/A'}</span>
          </div>
        </div>

        <div className={styles.leaveBalanceHeader}>Available days</div>

        <div className={styles.balanceGrid}>
          {employee.balances.map((b) => (
            <div key={b.leave_type_id} className={styles.balanceCard}>
              <div className={styles.cardHeader}>
                <span className={styles.cardTitle}>{getLeaveTypeCode(b)}</span>
                {editingId === b.id ? (
                  <div className={styles.editInputSmall}>
                    <input
                      type="number"
                      min={0}
                      max={365}
                      step="0.5"
                      autoFocus
                      {...register('allocated_days', { valueAsNumber: true })}
                    />
                    <Check
                      size={14}
                      className={styles.saveIcon}
                      onClick={() => b.id && !isPending && handleUpdate(b.id)}
                    />
                    <X
                      size={14}
                      className={styles.cancelIcon}
                      onClick={() => {
                        reset({ allocated_days: 0 });
                        setEditingId(null);
                      }}
                    />
                  </div>
                ) : (
                  !b.is_unlimited &&
                  b.id && (
                    <Edit2
                      size={12}
                      className={styles.editIconSmall}
                      onClick={() => {
                        setEditingId(b.id);
                        reset({ allocated_days: b.allocated_days || 0 });
                      }}
                    />
                  )
                )}
              </div>
              {editingId === b.id && errors.allocated_days?.message && (
                <div className={styles.fieldError}>{errors.allocated_days.message}</div>
              )}
              <div className={`${styles.cardValue} ${getLeaveTypeCode(b).toLowerCase()}`}>
                {b.is_unlimited ? 'Unlimited' : formatDays(b.available_days ?? 0)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </Dialog>
  );
};
