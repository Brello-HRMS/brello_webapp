import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { Modal } from '../../../../components/common/Modal/Modal';
import { Button } from '../../../../components/ui/Button/Button';
import {
  useCreateWorkAutomation,
  useUpdateWorkAutomation,
} from '../../hooks/useWorkProjectResources';
import { useWorkBoard } from '../../hooks/useWorkBoard';
import { PickerMenu } from '../shared/PickerMenu';
import { StatusPill } from '../shared/WorkBadges';
import { cx } from '../../utils/cx';

import { TRIGGER_META, TRIGGER_ORDER } from './automationMeta';
import styles from './Settings.module.scss';

import type { WorkAutomationRule } from '../../types/workTypes';

const automationSchema = z
  .object({
    name: z.string().trim().min(1, 'Name the automation').max(120, 'Keep it under 120 characters'),
    trigger_type: z.enum(['ON_STATUS_CHANGE', 'ON_TASK_CREATED', 'ON_ALL_SUBITEMS_DONE']),
    set_status_id: z.string().nullable(),
    flag_task: z.boolean(),
  })
  .refine((v) => !!v.set_status_id || v.flag_task, {
    message: 'Choose at least one action',
    path: ['set_status_id'],
  });

type AutomationForm = z.infer<typeof automationSchema>;

const DEFAULTS: AutomationForm = {
  name: '',
  trigger_type: 'ON_STATUS_CHANGE',
  set_status_id: null,
  flag_task: false,
};

const valuesFromRule = (rule: WorkAutomationRule): AutomationForm => ({
  name: rule.name,
  trigger_type: rule.trigger_type,
  set_status_id:
    typeof rule.actions?.set_status_id === 'string' ? rule.actions.set_status_id : null,
  flag_task: rule.actions?.flag_task === true,
});

interface AddAutomationModalProps {
  projectId: string;
  isOpen: boolean;
  onClose: () => void;
  /** When set, the modal edits this rule instead of creating one */
  rule?: WorkAutomationRule | null;
}

export const AddAutomationModal = ({
  projectId,
  isOpen,
  onClose,
  rule = null,
}: AddAutomationModalProps) => {
  const { statuses, statusById } = useWorkBoard(projectId);
  const createRule = useCreateWorkAutomation(projectId);
  const updateRule = useUpdateWorkAutomation(projectId);
  const isEditing = !!rule;
  const { control, register, handleSubmit, reset, formState } = useForm<AutomationForm>({
    resolver: zodResolver(automationSchema),
    defaultValues: DEFAULTS,
  });

  useEffect(() => {
    if (isOpen) reset(rule ? valuesFromRule(rule) : DEFAULTS);
  }, [isOpen, rule, reset]);

  function handleClose() {
    reset(DEFAULTS);
    onClose();
  }

  function handleCreate(values: AutomationForm) {
    const actions: Record<string, unknown> = {};
    if (values.set_status_id) actions.set_status_id = values.set_status_id;
    if (values.flag_task) actions.flag_task = true;
    if (rule) {
      updateRule.mutate(
        { ruleId: rule.id, payload: { name: values.name.trim(), actions } },
        { onSuccess: handleClose },
      );
      return;
    }
    createRule.mutate(
      { name: values.name.trim(), trigger_type: values.trigger_type, actions },
      { onSuccess: handleClose },
    );
  }

  return (
    <Modal isOpen={isOpen} onClose={handleClose} className={styles.formModal}>
      <form onSubmit={handleSubmit(handleCreate)} noValidate>
        <div className={styles.dialogBody}>
          <h2 className={styles.dialogTitle}>{isEditing ? 'Edit automation' : 'New automation'}</h2>

          <label className={styles.formField}>
            <span className={styles.formLabel}>Name</span>
            <input
              {...register('name')}
              className={styles.formInput}
              placeholder="e.g. Flag anything that gets blocked"
              autoFocus
              aria-invalid={!!formState.errors.name}
            />
            {formState.errors.name && (
              <span className={styles.formError} role="alert">
                {formState.errors.name.message}
              </span>
            )}
          </label>

          <fieldset className={styles.formField}>
            <legend className={styles.formLabel}>When</legend>
            <Controller
              control={control}
              name="trigger_type"
              render={({ field }) => (
                <div className={styles.radioCards} role="radiogroup" aria-label="Trigger">
                  {TRIGGER_ORDER.map((t) => (
                    <label
                      key={t}
                      className={cx(styles.radioCard, field.value === t && styles.radioCardActive)}
                    >
                      <input
                        type="radio"
                        name={field.name}
                        value={t}
                        checked={field.value === t}
                        disabled={isEditing && field.value !== t}
                        onChange={() => field.onChange(t)}
                      />
                      <span>
                        <span className={styles.strong}>{TRIGGER_META[t].label}</span>
                        <span className={styles.checkHint}>{TRIGGER_META[t].hint}</span>
                      </span>
                    </label>
                  ))}
                </div>
              )}
            />
            {isEditing && (
              <p className={styles.smallNote}>
                The trigger can&apos;t be changed. Create a new automation for a different trigger.
              </p>
            )}
          </fieldset>

          <fieldset className={styles.formField}>
            <legend className={styles.formLabel}>Then</legend>
            <div className={styles.actionRow}>
              <span className={styles.checkHint}>Set status to</span>
              <Controller
                control={control}
                name="set_status_id"
                render={({ field }) => (
                  <PickerMenu
                    value={field.value}
                    ariaLabel="Status to set"
                    options={statuses.map((s) => ({
                      value: s.id,
                      label: s.name,
                      icon: (
                        <span className={styles.matrixDot} style={{ backgroundColor: s.color }} />
                      ),
                    }))}
                    onChange={field.onChange}
                    footer={(close) =>
                      field.value ? (
                        <button
                          type="button"
                          className={styles.menuAction}
                          onClick={() => {
                            field.onChange(null);
                            close();
                          }}
                        >
                          Don&apos;t change status
                        </button>
                      ) : null
                    }
                    trigger={() => (
                      <span className={styles.chipTrigger}>
                        {field.value ? (
                          <StatusPill status={statusById.get(field.value)} />
                        ) : (
                          <span className={styles.muted}>Don&apos;t change</span>
                        )}
                      </span>
                    )}
                  />
                )}
              />
            </div>
            <label className={styles.checkRow}>
              <input type="checkbox" className={styles.checkbox} {...register('flag_task')} />
              <span>Flag the task</span>
            </label>
            {formState.errors.set_status_id && (
              <span className={styles.formError} role="alert">
                {formState.errors.set_status_id.message}
              </span>
            )}
          </fieldset>
        </div>
        <div className={styles.dialogFooter}>
          <Button type="button" variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={createRule.isPending || updateRule.isPending}>
            {isEditing ? 'Save changes' : 'Create automation'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
