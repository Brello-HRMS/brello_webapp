import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { Dialog, Button } from '../../../../components/common';
import { useCreateOfferCandidate } from '../../hooks/useOfferCandidates';
import { addCandidateSchema } from '../../validation/offerSchemas';

import styles from './AddCandidateModal.module.scss';

import type { CreateOfferCandidateParams, OfferCandidate } from '../../types/offerTypes';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  /** Called with the new candidate, e.g. to offer "Create offer now". */
  onCreated?: (candidate: OfferCandidate) => void;
}

export const AddCandidateModal = ({ isOpen, onClose, onCreated }: Props) => {
  const { mutate: createCandidate, isPending } = useCreateOfferCandidate();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateOfferCandidateParams>({
    resolver: zodResolver(addCandidateSchema) as never,
    defaultValues: {
      first_name: '',
      last_name: '',
      email: '',
      phone: '',
      applied_for: '',
      current_company: '',
    },
  });

  const onSubmit = (data: CreateOfferCandidateParams) => {
    const payload: CreateOfferCandidateParams = {
      ...data,
      first_name: data.first_name.trim(),
      last_name: data.last_name.trim(),
      email: data.email.trim(),
      phone: data.phone?.trim() || undefined,
      applied_for: data.applied_for?.trim() || undefined,
      current_company: data.current_company?.trim() || undefined,
      experience_years:
        data.experience_years !== undefined && !Number.isNaN(data.experience_years)
          ? data.experience_years
          : undefined,
    };
    createCandidate(payload, {
      onSuccess: (res) => {
        reset();
        onClose();
        if (res?.data) onCreated?.(res.data);
      },
    });
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const actions = (
    <>
      <Button variant="ghost" type="button" onClick={handleClose} disabled={isPending}>
        Cancel
      </Button>
      <Button variant="primary" type="submit" form="add-candidate-form" disabled={isPending}>
        {isPending ? 'Adding...' : 'Add candidate'}
      </Button>
    </>
  );

  return (
    <Dialog
      open={isOpen}
      onClose={handleClose}
      title="Add candidate"
      maxWidth="600px"
      position="right"
      actions={actions}
    >
      <form id="add-candidate-form" onSubmit={handleSubmit(onSubmit)} className={styles.form}>
        <div className={styles.row}>
          <div className={styles.field}>
            <label className={styles.label}>First name *</label>
            <input
              className={`${styles.input} ${errors.first_name ? styles.error : ''}`}
              {...register('first_name')}
              placeholder="John"
            />
            {errors.first_name && (
              <span className={styles.errorMsg}>{errors.first_name.message}</span>
            )}
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Last name *</label>
            <input
              className={`${styles.input} ${errors.last_name ? styles.error : ''}`}
              {...register('last_name')}
              placeholder="Doe"
            />
            {errors.last_name && (
              <span className={styles.errorMsg}>{errors.last_name.message}</span>
            )}
          </div>
        </div>

        <div className={styles.field}>
          <label className={styles.label}>Email *</label>
          <input
            className={`${styles.input} ${errors.email ? styles.error : ''}`}
            type="email"
            {...register('email')}
            placeholder="john.doe@example.com"
          />
          {errors.email && <span className={styles.errorMsg}>{errors.email.message}</span>}
        </div>

        <div className={styles.row}>
          <div className={styles.field}>
            <label className={styles.label}>Phone</label>
            <input className={styles.input} {...register('phone')} placeholder="+91 9876543210" />
            {errors.phone && <span className={styles.errorMsg}>{errors.phone.message}</span>}
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Applied for</label>
            <input
              className={styles.input}
              {...register('applied_for')}
              placeholder="Software Engineer"
            />
          </div>
        </div>

        <div className={styles.row}>
          <div className={styles.field}>
            <label className={styles.label}>Current company</label>
            <input
              className={styles.input}
              {...register('current_company')}
              placeholder="ACME Corp"
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Experience (years)</label>
            <input
              className={styles.input}
              type="number"
              step="0.5"
              min={0}
              max={60}
              {...register('experience_years', { valueAsNumber: true })}
              placeholder="3"
            />
            {errors.experience_years && (
              <span className={styles.errorMsg}>{errors.experience_years.message}</span>
            )}
          </div>
        </div>
      </form>
    </Dialog>
  );
};
