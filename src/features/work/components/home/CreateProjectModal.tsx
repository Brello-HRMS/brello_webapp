import { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, Kanban, Repeat } from 'lucide-react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';

import { Modal } from '../../../../components/common/Modal/Modal';
import { Button } from '../../../../components/ui/Button/Button';
import { useCreateWorkProject, useWorkKeyCheck } from '../../hooks/useWorkProjects';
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
  sprints_enabled: z.boolean(),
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

const randomSwatch = () =>
  WORK_COLOR_SWATCHES[Math.floor(Math.random() * WORK_COLOR_SWATCHES.length)];

const emptyForm = (): ProjectForm => ({
  name: '',
  key_prefix: '',
  description: '',
  color: randomSwatch(),
  sprints_enabled: false,
});

const MODES = [
  {
    value: false,
    label: 'Simple',
    hint: 'A board and list. Good for most teams.',
    icon: Kanban,
  },
  {
    value: true,
    label: 'Sprints',
    hint: 'Adds a backlog, sprints and story points.',
    icon: Repeat,
  },
];

interface CreateProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CreateProjectModal = ({ isOpen, onClose }: CreateProjectModalProps) => (
  <Modal isOpen={isOpen} onClose={onClose} className={styles.modal}>
    {/* Mounted only while open, so every opening starts from a fresh form */}
    {isOpen && <CreateProjectForm onClose={onClose} />}
  </Modal>
);

const CreateProjectForm = ({ onClose }: { onClose: () => void }) => {
  const navigate = useNavigate();
  const createProject = useCreateWorkProject();
  const form = useForm<ProjectForm>({
    resolver: zodResolver(projectSchema),
    defaultValues: emptyForm(),
  });
  const [showCustomize, setShowCustomize] = useState(false);
  const { register, handleSubmit, control, setValue, formState } = form;
  const name = useWatch({ control, name: 'name' });
  const keyPrefix = useWatch({ control, name: 'key_prefix' });
  const color = useWatch({ control, name: 'color' });
  const keyTouched = formState.dirtyFields.key_prefix;
  const { check: keyCheck } = useWorkKeyCheck(keyPrefix ?? '');
  const keyTaken = keyCheck && keyCheck.valid && !keyCheck.available ? keyCheck : null;

  // A suggested key that another project uses steps to the next free one
  useEffect(() => {
    if (!keyTouched && keyTaken?.suggestion && keyTaken.suggestion !== keyPrefix) {
      setValue('key_prefix', keyTaken.suggestion, { shouldValidate: false });
    }
  }, [keyTouched, keyTaken, keyPrefix, setValue]);

  // Keep the key in sync with the name until the user edits it themselves
  useEffect(() => {
    if (!keyTouched) setValue('key_prefix', suggestKey(name), { shouldValidate: false });
  }, [name, keyTouched, setValue]);

  function handleCreate(values: ProjectForm) {
    if (keyTaken) {
      setShowCustomize(true);
      return;
    }
    createProject.mutate(
      {
        name: values.name.trim(),
        key_prefix: values.key_prefix.toUpperCase(),
        description: values.description?.trim() || undefined,
        color: values.color,
        sprints_enabled: values.sprints_enabled,
      },
      {
        onSuccess: (project) => {
          showToast(`${project.name} is ready`, 'success');
          onClose();
          navigate(`/work/${project.id}`);
        },
      },
    );
  }

  return (
    <form onSubmit={handleSubmit(handleCreate)} noValidate>
      <div className={styles.modalBody}>
        <h2 className={styles.modalTitle}>Create project</h2>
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

        <div className={styles.field}>
          <span id="work-project-mode">How does this team work?</span>
          <Controller
            control={control}
            name="sprints_enabled"
            render={({ field }) => (
              <div
                className={styles.modeOptions}
                role="radiogroup"
                aria-labelledby="work-project-mode"
              >
                {MODES.map(({ value, label, hint, icon: Icon }) => (
                  <button
                    key={label}
                    type="button"
                    role="radio"
                    aria-checked={field.value === value}
                    className={cx(styles.modeOption, field.value === value && styles.modeActive)}
                    onClick={() => field.onChange(value)}
                  >
                    <Icon size={18} aria-hidden />
                    <strong>{label}</strong>
                    <small>{hint}</small>
                  </button>
                ))}
              </div>
            )}
          />
          <small>You can change this later in project settings.</small>
        </div>

        <button
          type="button"
          className={styles.customizeToggle}
          aria-expanded={
            showCustomize || !!formState.errors.key_prefix || (!!keyTaken && !!keyTouched)
          }
          onClick={() => setShowCustomize((v) => !v)}
        >
          {showCustomize || formState.errors.key_prefix || (keyTaken && keyTouched) ? (
            <ChevronDown size={16} aria-hidden />
          ) : (
            <ChevronRight size={16} aria-hidden />
          )}
          Customize
          <span className={styles.customizeSummary}>
            <span className={styles.customizeDot} style={{ backgroundColor: color }} />
            {(keyPrefix || 'KEY').toUpperCase()}
          </span>
        </button>

        {(showCustomize || !!formState.errors.key_prefix || (!!keyTaken && !!keyTouched)) && (
          <>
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
              {formState.errors.key_prefix ? (
                <em role="alert">{formState.errors.key_prefix.message}</em>
              ) : (
                keyTaken &&
                keyTouched && (
                  <em role="alert">
                    Used by “{keyTaken.used_by}”.
                    {keyTaken.suggestion && (
                      <>
                        {' '}
                        <button
                          type="button"
                          className={styles.inlineLink}
                          onClick={() =>
                            setValue('key_prefix', keyTaken.suggestion ?? '', {
                              shouldValidate: true,
                            })
                          }
                        >
                          Use {keyTaken.suggestion}
                        </button>
                      </>
                    )}
                  </em>
                )
              )}
            </label>

            <div className={styles.field}>
              <span>Colour</span>
              <Controller
                control={control}
                name="color"
                render={({ field }) => (
                  <div className={styles.swatches} role="radiogroup" aria-label="Project colour">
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

            <label className={styles.field}>
              <span>Description (optional)</span>
              <textarea
                {...register('description')}
                rows={2}
                placeholder="What is this project about?"
              />
            </label>
          </>
        )}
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
  );
};
