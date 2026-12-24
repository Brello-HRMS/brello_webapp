import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  CalendarDays,
  ChevronDown,
  ChevronRight,
  FileStack,
  Hash,
  Layers,
  Zap,
} from 'lucide-react';

import { Modal } from '../../../../components/common/Modal/Modal';
import { Button } from '../../../../components/ui/Button/Button';
import { useWorkBoard } from '../../hooks/useWorkBoard';
import { useWorkSprints } from '../../hooks/useWorkProjectResources';
import { useCreateWorkTask } from '../../hooks/useWorkTaskMutations';
import { useWorkTemplates } from '../../hooks/useWorkWatchersTemplates';
import { showToast } from '../../../ToastFeature/ShowToast';
import { useWorkSchema } from '../../hooks/useWorkSchema';
import { MemberAvatar, PriorityIcon, StatusPill, TaskTypeIcon } from '../shared/WorkBadges';
import { PickerMenu } from '../shared/PickerMenu';
import { LabelEditor } from '../shared/LabelEditor';
import { CustomFieldInput } from '../shared/CustomFieldInput';

import styles from './CreateTaskModal.module.scss';

import type { CreateTaskDefaults } from '../layout/workOutletContext';
import type { WorkTaskTemplate } from '../../types/workTypes';

const createTaskSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Give the task a title')
      .max(255, 'Keep the title under 255 characters'),
    description: z.string().max(20000).optional(),
    task_type: z.string().min(1),
    status_id: z.string().min(1, 'Pick a status'),
    priority: z.string().min(1),
    assignee_id: z.string().nullable(),
    sprint_id: z.string().nullable(),
    epic_id: z.string().nullable(),
    start_date: z.string().nullable(),
    due_date: z.string().nullable(),
    story_points: z
      .union([z.number().int().min(0).max(999), z.nan()])
      .nullable()
      .optional(),
    labels: z.array(z.string()),
    custom_values: z.record(z.string(), z.unknown()),
  })
  .refine((v) => !v.start_date || !v.due_date || v.start_date <= v.due_date, {
    message: 'Due date must be on or after the start date',
    path: ['due_date'],
  });

type CreateTaskForm = z.infer<typeof createTaskSchema>;

interface CreateTaskModalProps {
  projectId: string;
  isOpen: boolean;
  onClose: () => void;
  defaults?: CreateTaskDefaults;
  onCreated?: (taskId: string) => void;
}

export const CreateTaskModal = ({
  projectId,
  isOpen,
  onClose,
  defaults,
  onCreated,
}: CreateTaskModalProps) => {
  const { board, statuses, epics, labels: projectLabels, sprintsEnabled } = useWorkBoard(projectId);
  const { data: sprints = [] } = useWorkSprints(projectId);
  const createTask = useCreateWorkTask(projectId);
  const schema = useWorkSchema();
  const [createAnother, setCreateAnother] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [template, setTemplate] = useState<WorkTaskTemplate | null>(null);
  // Templates add sub-items, so they are offered only for top-level tasks
  const canUseTemplates = !defaults?.parent_task_id;
  const { data: templates = [] } = useWorkTemplates(
    isOpen && canUseTemplates ? projectId : undefined,
  );

  const defaultStatusId =
    defaults?.status_id ?? statuses.find((s) => s.is_default)?.id ?? statuses[0]?.id ?? '';

  const buildDefaults = (): CreateTaskForm => ({
    title: '',
    description: '',
    task_type: defaults?.task_type ?? schema.defaultType,
    status_id: defaultStatusId,
    priority: defaults?.priority ?? schema.defaultPriority,
    assignee_id: defaults?.assignee_id ?? null,
    sprint_id: defaults?.sprint_id ?? null,
    epic_id: defaults?.epic_id ?? null,
    start_date: defaults?.start_date ?? null,
    due_date: defaults?.due_date ?? null,
    story_points: null,
    labels: [],
    custom_values: {},
  });

  const form = useForm<CreateTaskForm>({
    resolver: zodResolver(createTaskSchema),
    defaultValues: buildDefaults(),
  });
  const { control, register, handleSubmit, reset, setError, setValue, getValues, formState } = form;

  // Re-seed the form each time the modal opens (defaults differ per entry point)
  useEffect(() => {
    if (isOpen) {
      reset(buildDefaults());
      setShowMore(false);
      setTemplate(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, defaultStatusId]);

  const taskType = useWatch({ control, name: 'task_type' });
  const customFields = board?.customFields ?? [];
  const openSprints = useMemo(
    () => sprints.filter((s) => s.sprint_status !== 'COMPLETED'),
    [sprints],
  );

  /** Fills the form from a template; the title is kept if one was typed */
  function applyTemplate(templateId: string) {
    const picked = templates.find((t) => t.id === templateId);
    if (!picked) return;
    setTemplate(picked);
    if (!getValues('title').trim()) setValue('title', picked.title);
    setValue('description', picked.description ?? '');
    setValue('task_type', picked.task_type);
    setValue('priority', picked.priority);
    setValue('labels', picked.labels);
    setValue('story_points', picked.story_points);
    if (picked.labels.length || picked.story_points !== null) setShowMore(true);
  }

  function handleCreate(values: CreateTaskForm) {
    // Required custom fields are defined per project, so validate them here
    const missing = customFields.find((f) => {
      const v = values.custom_values[f.key];
      return (
        f.is_required &&
        (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length))
      );
    });
    if (missing) {
      setError('custom_values', { message: `${missing.label} is required` });
      return;
    }
    // Hidden by "More options" — open it so the error is visible
    if (values.start_date && values.due_date && values.start_date > values.due_date) {
      setShowMore(true);
    }

    const points = values.story_points;
    createTask.mutate(
      {
        title: values.title.trim(),
        description: values.description?.trim() || undefined,
        task_type: values.task_type,
        status_id: values.status_id,
        priority: values.priority,
        assignee_id: values.assignee_id,
        sprint_id: sprintsEnabled ? values.sprint_id : null,
        epic_id: values.task_type === 'EPIC' ? null : values.epic_id,
        start_date: values.start_date,
        due_date: values.due_date,
        story_points:
          sprintsEnabled && typeof points === 'number' && !Number.isNaN(points) ? points : null,
        labels: values.labels,
        custom_values: values.custom_values,
        parent_task_id: defaults?.parent_task_id,
        is_triage: defaults?.is_triage,
        template_id: template?.id,
      },
      {
        onSuccess: (task) => {
          showToast(`${task.task_key} created`, 'success');
          onCreated?.(task.id);
          if (createAnother) {
            reset({ ...values, title: '', description: '', custom_values: {}, labels: [] });
            setTemplate(null);
          } else {
            onClose();
          }
        },
      },
    );
  }

  const statusOptions = statuses.map((s) => ({
    value: s.id,
    label: s.name,
    icon: <span className={styles.dot} style={{ backgroundColor: s.color }} />,
  }));
  const memberOptions = (board?.teamMembers ?? []).map((m) => ({
    value: m.id,
    label: m.name,
    hint: m.email,
    icon: <MemberAvatar member={m} size="xs" />,
  }));

  // Required fields stay in view; the rest wait under "More options"
  const requiredFields = customFields.filter((f) => f.is_required);
  const optionalFields = customFields.filter((f) => !f.is_required);

  const renderCustomFields = (fields: typeof customFields) => (
    <div className={styles.section}>
      <Controller
        control={control}
        name="custom_values"
        render={({ field }) => (
          <div className={styles.customGrid}>
            {fields.map((cf) => (
              <label key={cf.id} className={styles.customField}>
                <span className={styles.customLabel}>
                  {cf.label}
                  {cf.is_required && <span className={styles.required}>*</span>}
                </span>
                <CustomFieldInput
                  field={cf}
                  value={field.value[cf.key]}
                  onChange={(v) => field.onChange({ ...field.value, [cf.key]: v })}
                />
              </label>
            ))}
          </div>
        )}
      />
    </div>
  );

  return (
    <Modal isOpen={isOpen} onClose={onClose} className={styles.modal}>
      <form onSubmit={handleSubmit(handleCreate)} className={styles.form} noValidate>
        <header className={styles.header}>
          <h2 className={styles.title}>
            {defaults?.is_triage ? 'New intake request' : 'Create task'}
          </h2>
          <Controller
            control={control}
            name="task_type"
            render={({ field }) => (
              <PickerMenu
                value={field.value}
                ariaLabel="Task type"
                options={schema.creatableTypes.map((type) => ({
                  value: type,
                  label: schema.typeMeta(type).label,
                  icon: <TaskTypeIcon type={type} size={12} />,
                }))}
                onChange={field.onChange}
                trigger={() => (
                  <span className={styles.typeChip}>
                    <TaskTypeIcon type={field.value} size={12} />
                    {schema.typeMeta(field.value).label}
                    <ChevronDown size={14} aria-hidden />
                  </span>
                )}
              />
            )}
          />
          {canUseTemplates && templates.length > 0 && (
            <PickerMenu
              value={template?.id ?? null}
              ariaLabel="Start from a template"
              options={templates.map((t) => ({
                value: t.id,
                label: t.name,
                hint: t.sub_items.length
                  ? `${t.sub_items.length} sub-item${t.sub_items.length === 1 ? '' : 's'}`
                  : undefined,
                icon: <TaskTypeIcon type={t.task_type} size={12} />,
              }))}
              onChange={applyTemplate}
              footer={(close) =>
                template ? (
                  <button
                    type="button"
                    className={styles.menuAction}
                    onClick={() => {
                      setTemplate(null);
                      close();
                    }}
                  >
                    Don&apos;t use a template
                  </button>
                ) : null
              }
              trigger={() => (
                <span className={styles.typeChip}>
                  <FileStack size={14} aria-hidden />
                  {template ? template.name : 'Template'}
                  <ChevronDown size={14} aria-hidden />
                </span>
              )}
            />
          )}
          <span className={styles.projectTag}>{board?.project.name}</span>
        </header>

        <div className={styles.body}>
          <div className={styles.titleField}>
            <input
              {...register('title')}
              className={styles.titleInput}
              placeholder="What needs to be done?"
              aria-label="Title"
              aria-invalid={!!formState.errors.title}
              autoFocus
            />
            {formState.errors.title && (
              <p className={styles.error} role="alert">
                {formState.errors.title.message}
              </p>
            )}
          </div>

          <textarea
            {...register('description')}
            className={styles.description}
            placeholder="Add a description (optional)"
            aria-label="Description"
            rows={1}
            onInput={growTextarea}
          />

          <div className={styles.propertyGrid}>
            <Property label="Assignee">
              <Controller
                control={control}
                name="assignee_id"
                render={({ field }) => (
                  <PickerMenu
                    value={field.value}
                    options={memberOptions}
                    searchable
                    placeholder="Search people…"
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
                          Unassign
                        </button>
                      ) : null
                    }
                    trigger={() => (
                      <span className={styles.chip}>
                        <MemberAvatar
                          member={board?.teamMembers.find((m) => m.id === field.value)}
                          size="xs"
                          withName
                        />
                      </span>
                    )}
                  />
                )}
              />
            </Property>

            <Property label="Due date" error={formState.errors.due_date?.message}>
              <span className={styles.inlineInput}>
                <CalendarDays size={14} aria-hidden />
                <input
                  type="date"
                  {...register('due_date', { setValueAs: (v) => v || null })}
                  aria-label="Due date"
                />
              </span>
            </Property>

            <Property label="Priority">
              <Controller
                control={control}
                name="priority"
                render={({ field }) => (
                  <PickerMenu
                    value={field.value}
                    options={schema.priorityOrder.map((p) => ({
                      value: p,
                      label: schema.priorityMeta(p).label,
                      icon: <PriorityIcon priority={p} />,
                    }))}
                    onChange={field.onChange}
                    trigger={() => (
                      <span className={styles.chip}>
                        <PriorityIcon priority={field.value} withLabel />
                      </span>
                    )}
                  />
                )}
              />
            </Property>
          </div>

          {requiredFields.length > 0 && renderCustomFields(requiredFields)}

          <button
            type="button"
            className={styles.moreToggle}
            aria-expanded={showMore}
            onClick={() => setShowMore((v) => !v)}
          >
            {showMore ? (
              <ChevronDown size={16} aria-hidden />
            ) : (
              <ChevronRight size={16} aria-hidden />
            )}
            More options
          </button>

          {showMore && (
            <>
              <div className={styles.propertyGrid}>
                <Property label="Status">
                  <Controller
                    control={control}
                    name="status_id"
                    render={({ field }) => (
                      <PickerMenu
                        value={field.value}
                        options={statusOptions}
                        onChange={field.onChange}
                        trigger={() => (
                          <span className={styles.chip}>
                            <StatusPill status={statuses.find((s) => s.id === field.value)} />
                          </span>
                        )}
                      />
                    )}
                  />
                </Property>

                <Property label="Start date">
                  <span className={styles.inlineInput}>
                    <CalendarDays size={14} aria-hidden />
                    <input
                      type="date"
                      {...register('start_date', { setValueAs: (v) => v || null })}
                      aria-label="Start date"
                    />
                  </span>
                </Property>

                {sprintsEnabled && (
                  <Property label="Sprint">
                    <Controller
                      control={control}
                      name="sprint_id"
                      render={({ field }) => (
                        <PickerMenu
                          value={field.value}
                          options={openSprints.map((s) => ({
                            value: s.id,
                            label: s.name,
                            hint: s.sprint_status === 'ACTIVE' ? 'Active' : 'Planned',
                          }))}
                          emptyText="No open sprints"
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
                                Move to backlog
                              </button>
                            ) : null
                          }
                          trigger={() => (
                            <span className={styles.chip}>
                              <Layers size={14} aria-hidden />
                              {sprints.find((s) => s.id === field.value)?.name ?? 'Backlog'}
                            </span>
                          )}
                        />
                      )}
                    />
                  </Property>
                )}

                {taskType !== 'EPIC' && (
                  <Property label="Epic">
                    <Controller
                      control={control}
                      name="epic_id"
                      render={({ field }) => (
                        <PickerMenu
                          value={field.value}
                          options={epics.map((e) => ({
                            value: e.id,
                            label: e.title,
                            hint: e.task_key,
                            icon: <TaskTypeIcon type="EPIC" size={12} />,
                          }))}
                          emptyText="No epics yet"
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
                                Remove epic
                              </button>
                            ) : null
                          }
                          trigger={() => (
                            <span className={styles.chip}>
                              <Zap size={14} aria-hidden />
                              {epics.find((e) => e.id === field.value)?.title ?? 'None'}
                            </span>
                          )}
                        />
                      )}
                    />
                  </Property>
                )}

                {sprintsEnabled && (
                  <Property label="Story points">
                    <span className={styles.inlineInput}>
                      <Hash size={14} aria-hidden />
                      <input
                        type="number"
                        min={0}
                        max={999}
                        {...register('story_points', { valueAsNumber: true })}
                        placeholder="—"
                        aria-label="Story points"
                      />
                    </span>
                  </Property>
                )}
              </div>

              <div className={styles.section}>
                <span className={styles.sectionLabel}>Labels</span>
                <Controller
                  control={control}
                  name="labels"
                  render={({ field }) => (
                    <LabelEditor
                      value={field.value}
                      onChange={field.onChange}
                      suggestions={projectLabels}
                    />
                  )}
                />
              </div>

              {optionalFields.length > 0 && renderCustomFields(optionalFields)}
            </>
          )}

          {template && template.sub_items.length > 0 && (
            <p className={styles.templateNote}>
              Also creates {template.sub_items.length} sub-item
              {template.sub_items.length === 1 ? '' : 's'} from “{template.name}”:{' '}
              {template.sub_items.slice(0, 3).join(', ')}
              {template.sub_items.length > 3 ? '…' : ''}
            </p>
          )}

          {formState.errors.custom_values?.message && (
            <p className={styles.error} role="alert">
              {String(formState.errors.custom_values.message)}
            </p>
          )}
        </div>

        <footer className={styles.footer}>
          <label className={styles.another}>
            <input
              type="checkbox"
              checked={createAnother}
              onChange={(e) => setCreateAnother(e.target.checked)}
            />
            Create another
          </label>
          <div className={styles.footerActions}>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" isLoading={createTask.isPending}>
              Create
            </Button>
          </div>
        </footer>
      </form>
    </Modal>
  );
};

/** Grows a one-line textarea with its content */
const growTextarea = (e: FormEvent<HTMLTextAreaElement>) => {
  const el = e.currentTarget;
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight}px`;
};

const Property = ({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) => (
  <div className={styles.property}>
    <span className={styles.propertyLabel}>{label}</span>
    {children}
    {error && (
      <span className={styles.error} role="alert">
        {error}
      </span>
    )}
  </div>
);
