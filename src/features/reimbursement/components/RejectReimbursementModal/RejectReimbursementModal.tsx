import React, { useEffect } from 'react';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { Dialog } from '../../../../components/common/Dialog/Dialog';
import { Button } from '../../../../components/common/Button/Button';
import { TextArea } from '../../../../components/ui/TextArea/TextArea';
import {
  rejectReasonSchema,
  type RejectReasonFormData,
} from '../../validation/reimbursementSchema';

import styles from './RejectReimbursementModal.module.scss';

interface RejectReimbursementModalProps {
  open: boolean;
  /** How many claims are being rejected, for the title */
  count: number;
  isSubmitting?: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}

export const RejectReimbursementModal: React.FC<RejectReimbursementModalProps> = ({
  open,
  count,
  isSubmitting = false,
  onClose,
  onConfirm,
}) => {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<RejectReasonFormData>({
    resolver: zodResolver(rejectReasonSchema),
    defaultValues: { rejection_reason: '' },
  });

  useEffect(() => {
    if (open) reset({ rejection_reason: '' });
  }, [open, reset]);

  const onSubmit: SubmitHandler<RejectReasonFormData> = (data) => onConfirm(data.rejection_reason);

  return (
    <Dialog
      title={count === 1 ? 'Reject claim' : `Reject ${count} claims`}
      open={open}
      onClose={onClose}
      maxWidth="440px"
      actions={
        <div className={styles.footer}>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button variant="danger" onClick={handleSubmit(onSubmit)} isLoading={isSubmitting}>
            Reject
          </Button>
        </div>
      }
    >
      <TextArea
        label="Reason"
        required
        rows={3}
        autoFocus
        placeholder="e.g. Receipt is missing the GST number"
        error={errors.rejection_reason?.message}
        {...register('rejection_reason')}
      />
      <p className={styles.note}>The employee will see this reason.</p>
    </Dialog>
  );
};
