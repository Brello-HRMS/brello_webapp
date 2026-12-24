import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { FileStack, Pencil, Plus, Trash2 } from 'lucide-react';

import { Modal } from '../../../../components/common/Modal/Modal';
import { Button } from '../../../../components/ui/Button/Button';
import { useWorkBoard } from '../../hooks/useWorkBoard';
import { useWorkPermissions } from '../../hooks/useWorkPermissions';
import {
  useCreateWorkTemplate,
  useDeleteWorkTemplate,
  useUpdateWorkTemplate,
  useWorkTemplates,
} from '../../hooks/useWorkWatchersTemplates';
import { useWorkSchema } from '../../hooks/useWorkSchema';
import { WorkEmptyState, WorkErrorState, WorkSkeleton } from '../shared/WorkStates';
import { TaskTypeIcon } from '../shared/WorkBadges';
import { cx } from '../../utils/cx';

import { ConfirmDialog } from './ConfirmDialog';
import styles from './Settings.module.scss';

import type { WorkTaskTemplate } from '../../types/workTypes';
import type { WorkSchema } from '../../utils/workSchema';

/** Splits "a, b" (labels) or one-per-line text (sub-items) into clean entries */
const splitList = (text: string, separator: RegExp) =>
  text
    .split(separator)
    .map((s) => s.trim())
    .filter(Boolean);

const templateSchema = z.object({
  name: z.string().trim().min(1, 'Name the template').max(80, 'Keep it under 80 characters'),
  title: z.string().trim().min(1, 'Add a task title').max(255),
  description: z.string().max(20000),
  task_type: z.string().min(1),
  priority: z.string().min(1),
  story_points: z.string().refine((v) => v === '' || /^\d{1,3}$/.test(v), 'Use 0–999'),
  labels: z
    .string()
    .refine((v) => splitList(v, /,/).length <= 20, 'Up to 20 labels')
    .refine((v) => splitList(v, /,/).every((l) => l.length <= 40), 'Labels up to 40 characters'),
  sub_items: z
    .string()
    .refine((v) => splitList(v, /\n/).length <= 50, 'Up to 50 sub-items')
    .refine((v) => splitList(v, /\n/).every((l) => l.length <= 255), 'Keep each line under 255'),
});

type TemplateForm = z.infer<typeof templateSchema>;

const toForm = (t: WorkTaskTemplate | null, schema: WorkSchema): TemplateForm => ({
  name: t?.name ?? '',
  title: t?.title ?? '',
  description: t?.description ?? '',
  task_type: t?.task_type ?? schema.defaultType,
  priority: t?.priority ?? schema.defaultPriority,
  story_points: t?.story_points != null ? String(t.story_points) : '',
  labels: (t?.labels ?? []).join(', '),
  sub_items: (t?.sub_items ?? []).join('\n'),
});

// ─── Create / edit dialog ────────────────────────────────────────────────────

const TemplateFormModal = ({
  projectId,
  template,
  onClose,
}: {
  projectId: string;
  /** null creates a new template */
  template: WorkTaskTemplate | null;
  onClose: () => void;
}) => {
  const { sprintsEnabled } = useWorkBoard(projectId);
  const schema = useWorkSchema();
  const createTemplate = useCreateWorkTemplate(projectId);
  const updateTemplate = useUpdateWorkTemplate(projectId);
  const { register, handleSubmit, formState } = useForm<TemplateForm>({
    resolver: zodResolver(templateSchema),
    defaultValues: toForm(template, schema),
  });
  const isPending = createTemplate.isPending || updateTemplate.isPending;

  function handleSave(values: TemplateForm) {
    const payload = {
      name: values.name.trim(),
      title: values.title.trim(),
      description: values.description.trim() || null,
      task_type: values.task_type,
      priority: values.priority,
      story_points: values.story_points === '' ? null : Number(values.story_points),
      labels: splitList(values.labels, /,/),
      sub_items: splitList(values.sub_items, /\n/),
    };
    if (template) {
      updateTemplate.mutate({ templateId: template.id, ...payload }, { onSuccess: onClose });
    } else {
      createTemplate.mutate(payload, { onSuccess: onClose });
    }
  }

  const err = formState.errors;
  return (
    <Modal isOpen onClose={onClose} className={styles.formModal}>
      <form onSubmit={handleSubmit(handleSave)} noValidate>
        <div className={styles.dialogBody}>
          <h2 className={styles.dialogTitle}>{template ? 'Edit template' : 'New template'}</h2>

          <label className={styles.formField}>
            <span className={styles.formLabel}>Template name</span>
            <input
              className={styles.formInput}
              placeholder="e.g. Bug report"
              aria-invalid={!!err.name}
              autoFocus
              {...register('name')}
            />
            {err.name && <span className={styles.formError}>{err.name.message}</span>}
          </label>

          <label className={styles.formField}>
            <span className={styles.formLabel}>Task title</span>
            <input
              className={styles.formInput}
              placeholder="Used when the new task has no title yet"
              aria-invalid={!!err.title}
              {...register('title')}
            />
            {err.title && <span className={styles.formError}>{err.title.message}</span>}
          </label>

          <div className={styles.formRow}>
            <label className={styles.formField}>
              <span className={styles.formLabel}>Type</span>
              <select className={styles.formInput} {...register('task_type')}>
                {[
                  ...schema.creatableTypes,
                  // Keep an archived type selectable for a template that has it
                  ...(template && !schema.creatableTypes.includes(template.task_type)
                    ? [template.task_type]
                    : []),
                ].map((t) => (
                  <option key={t} value={t}>
                    {schema.typeMeta(t).label}
                  </option>
                ))}
              </select>
            </label>
            <label className={styles.formField}>
              <span className={styles.formLabel}>Priority</span>
              <select className={styles.formInput} {...register('priority')}>
                {schema.priorityOrder.map((p) => (
                  <option key={p} value={p}>
                    {schema.priorityMeta(p).label}
                  </option>
                ))}
              </select>
            </label>
            {sprintsEnabled && (
              <label className={styles.formField}>
                <span className={styles.formLabel}>Story points</span>
                <input
                  className={styles.formInput}
                  inputMode="numeric"
                  placeholder="None"
                  aria-invalid={!!err.story_points}
                  {...register('story_points')}
                />
                {err.story_points && (
                  <span className={styles.formError}>{err.story_points.message}</span>
                )}
              </label>
            )}
          </div>

          <label className={styles.formField}>
            <span className={styles.formLabel}>Description</span>
            <textarea
              className={cx(styles.formInput, styles.formTextarea)}
              rows={4}
              placeholder="Steps, acceptance criteria, checklist…"
              {...register('description')}
            />
          </label>

          <label className={styles.formField}>
            <span className={styles.formLabel}>Labels</span>
            <input
              className={styles.formInput}
              placeholder="Comma separated, e.g. frontend, release"
              aria-invalid={!!err.labels}
              {...register('labels')}
            />
            {err.labels && <span className={styles.formError}>{err.labels.message}</span>}
          </label>

          <label className={styles.formField}>
            <span className={styles.formLabel}>Sub-items</span>
            <textarea
              className={cx(styles.formInput, styles.formTextarea)}
              rows={4}
              placeholder={'One per line\nWrite tests\nUpdate docs'}
              aria-invalid={!!err.sub_items}
              {...register('sub_items')}
            />
            {err.sub_items ? (
              <span className={styles.formError}>{err.sub_items.message}</span>
            ) : (
              <span className={styles.smallNote}>
                Each line becomes a sub-item of the new task.
              </span>
            )}
          </label>
        </div>
        <footer className={styles.dialogFooter}>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending ? 'Saving…' : template ? 'Save changes' : 'Create template'}
          </Button>
        </footer>
      </form>
    </Modal>
  );
};

// ─── Section ─────────────────────────────────────────────────────────────────

export const TemplatesSection = ({ projectId }: { projectId: string }) => {
  const schema = useWorkSchema();
  const { data: templates = [], isLoading, isError, refetch } = useWorkTemplates(projectId);
  const { canCreate, canEdit, canDelete } = useWorkPermissions();
  const deleteTemplate = useDeleteWorkTemplate(projectId);
  // undefined = closed, null = new template
  const [editing, setEditing] = useState<WorkTaskTemplate | null | undefined>(undefined);
  const [toDelete, setToDelete] = useState<WorkTaskTemplate | null>(null);

  return (
    <section aria-labelledby="settings-templates-title" className={styles.stack}>
      <header className={styles.sectionHeader}>
        <div>
          <h2 id="settings-templates-title" className={styles.sectionTitle}>
            Task templates
          </h2>
          <p className={styles.sectionHint}>
            Start new tasks from a template in the Create dialog. A template fills in the type,
            priority, description and labels, and adds its sub-items. Save any task as a template
            from its ••• menu.
          </p>
        </div>
        {canCreate && (
          <button type="button" className={styles.primaryButton} onClick={() => setEditing(null)}>
            <Plus size={14} aria-hidden />
            New template
          </button>
        )}
      </header>

      {isLoading ? (
        <WorkSkeleton rows={3} />
      ) : isError ? (
        <WorkErrorState onRetry={() => void refetch()} />
      ) : templates.length === 0 ? (
        <WorkEmptyState
          icon={<FileStack size={28} />}
          title="No templates yet"
          description="Create one here, or open a task and choose ••• → Save as template."
        />
      ) : (
        <ul className={styles.ruleList}>
          {templates.map((t) => (
            <li key={t.id} className={styles.ruleItem}>
              <TaskTypeIcon type={t.task_type} size={14} />
              <div className={styles.ruleBody}>
                <div className={styles.ruleTitleRow}>
                  <span className={styles.strong}>{t.name}</span>
                </div>
                <p className={styles.ruleSentence}>
                  {[
                    t.title,
                    schema.priorityMeta(t.priority).label,
                    t.sub_items.length
                      ? `${t.sub_items.length} sub-item${t.sub_items.length === 1 ? '' : 's'}`
                      : null,
                    t.labels.length ? t.labels.join(', ') : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
              {canEdit && (
                <button
                  type="button"
                  className={styles.iconButton}
                  onClick={() => setEditing(t)}
                  aria-label={`Edit template ${t.name}`}
                >
                  <Pencil size={14} />
                </button>
              )}
              {canDelete && (
                <button
                  type="button"
                  className={cx(styles.iconButton, styles.iconButtonDanger)}
                  onClick={() => setToDelete(t)}
                  aria-label={`Delete template ${t.name}`}
                >
                  <Trash2 size={14} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {editing !== undefined && (
        <TemplateFormModal
          key={editing?.id ?? 'new'}
          projectId={projectId}
          template={editing}
          onClose={() => setEditing(undefined)}
        />
      )}

      <ConfirmDialog
        isOpen={!!toDelete}
        title={`Delete “${toDelete?.name ?? ''}”?`}
        description="The template is removed for everyone in the project. Tasks made from it aren't affected."
        isLoading={deleteTemplate.isPending}
        onClose={() => setToDelete(null)}
        onConfirm={() =>
          toDelete && deleteTemplate.mutate(toDelete.id, { onSettled: () => setToDelete(null) })
        }
      />
    </section>
  );
};
