import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { Modal } from '../../../../components/common/Modal/Modal';
import { Button } from '../../../../components/ui/Button/Button';
import { useCreateWorkSprint, useUpdateWorkSprint } from '../../hooks/useWorkProjectResources';
import { showToast } from '../../../ToastFeature/ShowToast';

import styles from './Backlog.module.scss';

import type { WorkSprint } from '../../types/workTypes';

const sprintSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Give the sprint a name')
      .max(120, 'Keep it under 120 characters'),
    goal: z.string().trim().max(2000).optional(),
    start_date: z.string().optional(),
    end_date: z.string().optional(),
  })
  .refine((v) => !v.start_date || !v.end_date || v.end_date >= v.start_date, {
    message: 'End date must be on or after the start date',
    path: ['end_date'],
  });

type SprintForm = z.infer<typeof sprintSchema>;

interface CreateSprintModalProps {
  projectId: string;
  isOpen: boolean;
  defaultName: string;
  onClose: () => void;
  /** When set, the modal edits this sprint instead of creating one */
  sprint?: WorkSprint | null;
}

const valuesFor = (sprint: WorkSprint | null, defaultName: string): SprintForm => ({
  name: sprint?.name ?? defaultName,
  goal: sprint?.goal ?? '',
  start_date: sprint?.start_date?.slice(0, 10) ?? '',
  end_date: sprint?.end_date?.slice(0, 10) ?? '',
});

export const CreateSprintModal = ({
  projectId,
  isOpen,
  defaultName,
  onClose,
  sprint = null,
}: CreateSprintModalProps) => {
  const createSprint = useCreateWorkSprint(projectId);
  const updateSprint = useUpdateWorkSprint(projectId);
  const { register, handleSubmit, reset, formState } = useForm<SprintForm>({
    resolver: zodResolver(sprintSchema),
    defaultValues: valuesFor(sprint, defaultName),
  });

  useEffect(() => {
    if (isOpen) reset(valuesFor(sprint, defaultName));
  }, [isOpen, sprint, defaultName, reset]);

  function handleCreate(values: SprintForm) {
    if (sprint) {
      // Empty fields clear the stored value
      updateSprint.mutate(
        {
          sprintId: sprint.id,
          payload: {
            name: values.name.trim(),
            goal: values.goal?.trim() || null,
            start_date: values.start_date || null,
            end_date: values.end_date || null,
          },
        },
        { onSuccess: onClose },
      );
      return;
    }
    createSprint.mutate(
      {
        name: values.name.trim(),
        goal: values.goal?.trim() || undefined,
        start_date: values.start_date || undefined,
        end_date: values.end_date || undefined,
      },
      {
        onSuccess: (sprint) => {
          showToast(`${sprint.name} created`, 'success');
          onClose();
        },
      },
    );
  }

  const { errors } = formState;

  return (
    <Modal isOpen={isOpen} onClose={onClose} className={styles.modal}>
      <form onSubmit={handleSubmit(handleCreate)} noValidate>
        <h2 className={styles.modalTitle}>{sprint ? 'Edit sprint' : 'Create sprint'}</h2>
        <div className={styles.modalBody}>
          <label className={styles.formField}>
            <span>Name</span>
            <input
              {...register('name')}
              className={styles.formInput}
              aria-invalid={!!errors.name}
              autoFocus
            />
            {errors.name && <span className={styles.formError}>{errors.name.message}</span>}
          </label>

          <label className={styles.formField}>
            <span>Sprint goal</span>
            <textarea
              {...register('goal')}
              className={styles.formTextarea}
              rows={3}
              placeholder="What should this sprint achieve?"
            />
          </label>

          <div className={styles.formRow}>
            <label className={styles.formField}>
              <span>Start date</span>
              <input type="date" {...register('start_date')} className={styles.formInput} />
            </label>
            <label className={styles.formField}>
              <span>End date</span>
              <input
                type="date"
                {...register('end_date')}
                className={styles.formInput}
                aria-invalid={!!errors.end_date}
              />
              {errors.end_date && (
                <span className={styles.formError}>{errors.end_date.message}</span>
              )}
            </label>
          </div>
        </div>
        <footer className={styles.modalFooter}>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={createSprint.isPending || updateSprint.isPending}>
            {sprint ? 'Save changes' : 'Create sprint'}
          </Button>
        </footer>
      </form>
    </Modal>
  );
};
