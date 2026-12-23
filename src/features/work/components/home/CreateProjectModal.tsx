import { useEffect } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';

import { Modal } from '../../../../components/common/Modal/Modal';
import { Button } from '../../../../components/ui/Button/Button';
import { useCreateWorkProject } from '../../hooks/useWorkProjects';
import { showToast } from '../../../ToastFeature/ShowToast';
import { WORK_COLOR_SWATCHES } from '../../utils/workMeta';
import { cx } from '../../utils/cx';

import styles from './WorkHome.module.scss';

const projectSchema = z.object({
  name: z.string().trim().min(2, 'Name needs at least 2 characters').max(120),
  key_prefix: z
    .string()
    .trim()
    .regex(/^[A-Za-z][A-Za-z0-9]{1,9}$/, '2–10 letters or numbers, starting with a letter'),
  description: z.string().max(500).optional(),
  color: z.string(),
});

type ProjectForm = z.infer<typeof projectSchema>;

/** "Mobile Banking App" → "MBA", "Payroll" → "PAYR" */
const suggestKey = (name: string): string => {
  const words = name
    .replace(/[^A-Za-z0-9 ]/g, '')
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2)
    return words
      .map((w) => w[0])
      .join('')
      .slice(0, 5)
      .toUpperCase();
  return (words[0] ?? '').slice(0, 4).toUpperCase();
};

interface CreateProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CreateProjectModal = ({ isOpen, onClose }: CreateProjectModalProps) => {
  const navigate = useNavigate();
  const createProject = useCreateWorkProject();
  const form = useForm<ProjectForm>({
    resolver: zodResolver(projectSchema),
    defaultValues: { name: '', key_prefix: '', description: '', color: WORK_COLOR_SWATCHES[0] },
  });
  const { register, handleSubmit, control, setValue, reset, formState } = form;
  const name = useWatch({ control, name: 'name' });
  const keyPrefix = useWatch({ control, name: 'key_prefix' });
  const keyTouched = formState.dirtyFields.key_prefix;

  useEffect(() => {
    if (isOpen) reset();
  }, [isOpen, reset]);

  // Keep the key in sync with the name until the user edits it themselves
  useEffect(() => {
    if (!keyTouched) setValue('key_prefix', suggestKey(name), { shouldValidate: false });
  }, [name, keyTouched, setValue]);

  function handleCreate(values: ProjectForm) {
    createProject.mutate(
      {
        name: values.name.trim(),
        key_prefix: values.key_prefix.toUpperCase(),
        description: values.description?.trim() || undefined,
        color: values.color,
      },
      {
        onSuccess: (project) => {
          showToast(`${project.name} is ready`, 'success');
          onClose();
          navigate(`/work/${project.id}/board`);
        },
      },
    );
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} className={styles.modal}>
      <form onSubmit={handleSubmit(handleCreate)} noValidate>
        <div className={styles.modalBody}>
          <h2 className={styles.modalTitle}>Create project</h2>
          <p className={styles.modalSubtitle}>
            Projects get a board, backlog, docs and a default workflow you can change later.
          </p>

          <label className={styles.field}>
            <span>Name</span>
            <input
              {...register('name')}
              placeholder="e.g. Mobile app relaunch"
              autoFocus
              aria-invalid={!!formState.errors.name}
            />
            {formState.errors.name && <em role="alert">{formState.errors.name.message}</em>}
          </label>

          <label className={styles.field}>
            <span>Key</span>
            <input
              {...register('key_prefix', {
                onChange: (e) => setValue('key_prefix', e.target.value.toUpperCase()),
              })}
              className={styles.keyInput}
              placeholder="MAR"
              maxLength={10}
              aria-invalid={!!formState.errors.key_prefix}
            />
            <small>Prefix for task IDs, e.g. {(keyPrefix || 'KEY').toUpperCase()}-1</small>
            {formState.errors.key_prefix && (
              <em role="alert">{formState.errors.key_prefix.message}</em>
            )}
          </label>

          <label className={styles.field}>
            <span>Description (optional)</span>
            <textarea
              {...register('description')}
              rows={3}
              placeholder="What is this project about?"
            />
          </label>

          <div className={styles.field}>
            <span>Color</span>
            <Controller
              control={control}
              name="color"
              render={({ field }) => (
                <div className={styles.swatches} role="radiogroup" aria-label="Project color">
                  {WORK_COLOR_SWATCHES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      role="radio"
                      aria-checked={field.value === c}
                      aria-label={c}
                      className={cx(styles.swatch, field.value === c && styles.swatchActive)}
                      style={{ backgroundColor: c }}
                      onClick={() => field.onChange(c)}
                    />
                  ))}
                </div>
              )}
            />
          </div>
        </div>

        <footer className={styles.modalFooter}>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={createProject.isPending}>
            Create project
          </Button>
        </footer>
      </form>
    </Modal>
  );
};
