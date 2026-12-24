import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { Copy } from 'lucide-react';
import { z } from 'zod';

import { useWorkBoard } from '../../hooks/useWorkBoard';
import {
  useDeleteWorkProject,
  useUpdateWorkProject,
  useWorkClientProjects,
  useWorkKeyCheck,
} from '../../hooks/useWorkProjects';
import { useWorkPermissions } from '../../hooks/useWorkPermissions';
import { MemberAvatar } from '../shared/WorkBadges';
import { HEALTH_META, WORK_COLOR_SWATCHES } from '../../utils/workMeta';
import { formatLongDate } from '../../utils/workFormat';
import { cx } from '../../utils/cx';
import { envVars } from '../../../../utils/envVars';
import { showToast } from '../../../ToastFeature/ShowToast';

import { ConfirmDialog } from './ConfirmDialog';
import styles from './Settings.module.scss';

import type { WorkHealthStatus, WorkTeamMember, WorkProject } from '../../types/workTypes';

const HEALTH_OPTIONS = Object.keys(HEALTH_META) as WorkHealthStatus[];

const projectSchema = z.object({
  name: z.string().trim().min(2, 'Name needs at least 2 characters').max(120),
  description: z.string().max(2000),
  color: z.string(),
  health_status: z.enum(['ON_TRACK', 'AT_RISK', 'OFF_TRACK']),
  owner_id: z.string().min(1, 'Pick an owner'),
});

type ProjectForm = z.infer<typeof projectSchema>;

// ─── Task key ────────────────────────────────────────────────────────────────

const KEY_FORMAT = /^[A-Z][A-Z0-9]{1,9}$/;

/** The prefix in every task ID (WEB-12). Renaming renumbers nothing. */
const TaskKeySetting = ({
  project,
  canEdit,
  taskCount,
}: {
  project: WorkProject;
  canEdit: boolean;
  taskCount: number;
}) => {
  const updateProject = useUpdateWorkProject(project.id);
  const [draft, setDraft] = useState(project.key_prefix);
  const [confirming, setConfirming] = useState(false);
  const next = draft.trim().toUpperCase();
  const changed = next !== project.key_prefix;
  const wellFormed = KEY_FORMAT.test(next);
  const { check, isChecking } = useWorkKeyCheck(next, project.id, canEdit && changed && wellFormed);
  const taken = changed && check && !check.available ? check : null;
  const canSave = changed && wellFormed && !!check?.available && !isChecking;

  let message: string | null = null;
  if (changed && next && !wellFormed) message = '2–10 letters or numbers, starting with a letter.';
  else if (taken?.used_by)
    message = `Used by “${taken.used_by}”.${taken.suggestion ? ` Try ${taken.suggestion}.` : ''}`;

  return (
    <div className={styles.card}>
      <h3 className={styles.cardTitle} id="settings-key-title">
        Task key
      </h3>
      <p className={styles.sectionHint}>
        Every task ID starts with it, like{' '}
        <code className={styles.code}>{project.key_prefix}-12</code>.
        {(project.previous_key_prefixes?.length ?? 0) > 0 && (
          <> Old keys ({project.previous_key_prefixes?.join(', ')}) still open their tasks.</>
        )}
      </p>
      {canEdit ? (
        <div className={styles.keyRow}>
          <input
            className={cx(styles.formInput, styles.keyInput)}
            value={draft}
            maxLength={10}
            aria-labelledby="settings-key-title"
            aria-invalid={!!message}
            aria-describedby="settings-key-message"
            onChange={(e) => setDraft(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
          />
          {changed && (
            <>
              <button
                type="button"
                className={styles.primaryButtonSm}
                disabled={!canSave || updateProject.isPending}
                onClick={() => setConfirming(true)}
              >
                Rename
              </button>
              <button
                type="button"
                className={styles.linkButton}
                onClick={() => setDraft(project.key_prefix)}
              >
                Cancel
              </button>
            </>
          )}
        </div>
      ) : (
        <code className={styles.code}>{project.key_prefix}</code>
      )}
      <p
        id="settings-key-message"
        className={message ? styles.formError : styles.smallNote}
        aria-live="polite"
      >
        {message ??
          (changed && wellFormed
            ? isChecking
              ? 'Checking…'
              : `${project.key_prefix}-12 becomes ${next}-12.`
            : '\u00a0')}
      </p>

      <ConfirmDialog
        isOpen={confirming}
        title={`Change the key to ${next}?`}
        confirmLabel="Rename keys"
        isLoading={updateProject.isPending}
        onClose={() => setConfirming(false)}
        onConfirm={() =>
          updateProject.mutate({ key_prefix: next }, { onSettled: () => setConfirming(false) })
        }
        description={
          <>
            All {taskCount} {taskCount === 1 ? 'task' : 'tasks'} get the new key and keep their
            numbers ({project.key_prefix}-12 becomes {next}-12). Links and mentions with the old
            keys still open the right task. New tasks continue the numbering.
          </>
        }
      />
    </div>
  );
};

// ─── Editable details ────────────────────────────────────────────────────────

const ProjectDetailsForm = ({
  project,
  members,
}: {
  project: WorkProject;
  members: WorkTeamMember[];
}) => {
  const updateProject = useUpdateWorkProject(project.id);
  const { register, handleSubmit, control, reset, formState } = useForm<ProjectForm>({
    resolver: zodResolver(projectSchema),
    defaultValues: {
      name: project.name,
      description: project.description ?? '',
      color: project.color,
      health_status: project.health_status,
      owner_id: project.owner_id,
    },
  });

  // The project owner may have left the org list; keep them selectable.
  const ownerListed = members.some((m) => m.id === project.owner_id);

  function handleSave(values: ProjectForm) {
    updateProject.mutate({
      name: values.name.trim(),
      description: values.description.trim(),
      color: values.color,
      health_status: values.health_status,
      ...(values.owner_id !== project.owner_id ? { owner_id: values.owner_id } : {}),
    });
  }

  return (
    <form className={cx(styles.card, styles.stack)} onSubmit={handleSubmit(handleSave)} noValidate>
      <label className={styles.formField}>
        <span className={styles.formLabel}>Name</span>
        <input
          className={styles.formInput}
          aria-invalid={!!formState.errors.name}
          {...register('name')}
        />
        {formState.errors.name && (
          <span className={styles.formError}>{formState.errors.name.message}</span>
        )}
      </label>

      <label className={styles.formField}>
        <span className={styles.formLabel}>Description</span>
        <textarea
          className={cx(styles.formInput, styles.formTextarea)}
          rows={3}
          placeholder="What is this project for?"
          {...register('description')}
        />
      </label>

      <div className={styles.formRow}>
        <label className={styles.formField}>
          <span className={styles.formLabel}>Health</span>
          <select className={styles.formInput} {...register('health_status')}>
            {HEALTH_OPTIONS.map((h) => (
              <option key={h} value={h}>
                {HEALTH_META[h].label}
              </option>
            ))}
          </select>
        </label>

        <label className={styles.formField}>
          <span className={styles.formLabel}>Owner</span>
          <select
            className={styles.formInput}
            aria-invalid={!!formState.errors.owner_id}
            {...register('owner_id')}
          >
            {!ownerListed && <option value={project.owner_id}>Current owner</option>}
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <Controller
        control={control}
        name="color"
        render={({ field }) => (
          <fieldset className={styles.formField}>
            <legend className={styles.formLabel}>Colour</legend>
            <div className={styles.inlineRow} role="radiogroup" aria-label="Project colour">
              {WORK_COLOR_SWATCHES.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={field.value === c}
                  aria-label={c}
                  className={cx(styles.swatchButton, field.value === c && styles.swatchActive)}
                  style={{ backgroundColor: c }}
                  onClick={() => field.onChange(c)}
                />
              ))}
            </div>
          </fieldset>
        )}
      />

      <div className={styles.formActions}>
        <button
          type="button"
          className={styles.secondaryButton}
          disabled={!formState.isDirty || updateProject.isPending}
          onClick={() => reset()}
        >
          Discard
        </button>
        <button
          type="submit"
          className={styles.primaryButton}
          disabled={!formState.isDirty || updateProject.isPending}
        >
          {updateProject.isPending ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </form>
  );
};

// ─── Read-only details (no edit access) ──────────────────────────────────────

const ProjectDetailsReadOnly = ({
  project,
  owner,
}: {
  project: WorkProject;
  owner: WorkTeamMember | undefined;
}) => {
  const health = HEALTH_META[project.health_status] ?? HEALTH_META.ON_TRACK;
  return (
    <dl className={styles.infoGrid}>
      <dt>Name</dt>
      <dd>{project.name}</dd>

      <dt>Colour</dt>
      <dd className={styles.inlineRow}>
        <span
          className={styles.swatchStatic}
          style={{ backgroundColor: project.color }}
          aria-hidden
        />
        <span className={styles.muted}>{project.color}</span>
      </dd>

      <dt>Health</dt>
      <dd>
        <span className={styles.pill} style={{ color: health.color, backgroundColor: health.bg }}>
          {health.label}
        </span>
      </dd>

      <dt>Owner</dt>
      <dd>
        <MemberAvatar member={owner} withName />
      </dd>

      <dt>Description</dt>
      <dd>{project.description?.trim() || <span className={styles.muted}>No description</span>}</dd>
    </dl>
  );
};

// ─── Simple / Sprints mode ───────────────────────────────────────────────────

const SprintsToggle = ({ project, canEdit }: { project: WorkProject; canEdit: boolean }) => {
  const updateProject = useUpdateWorkProject(project.id);
  const enabled = project.sprints_enabled !== false;
  return (
    <div className={cx(styles.card, styles.toggleCard)}>
      <div>
        <h3 className={styles.cardTitle} id="settings-sprints-title">
          Use sprints
        </h3>
        <p className={styles.sectionHint}>
          {enabled
            ? 'Shows the backlog, sprints and story points. Turn off for a simple board.'
            : 'Off: a simple board and list. Turn on to plan work in sprints with a backlog and story points.'}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-labelledby="settings-sprints-title"
        disabled={!canEdit || updateProject.isPending}
        className={cx(styles.switch, enabled && styles.switchOn)}
        onClick={() => updateProject.mutate({ sprints_enabled: !enabled })}
      >
        <span className={styles.switchThumb} />
      </button>
    </div>
  );
};

// ─── Workload capacity ───────────────────────────────────────────────────────

/** Weekly limit per person used by the Workload view to flag overload. */
const CapacitySetting = ({ project, canEdit }: { project: WorkProject; canEdit: boolean }) => {
  const updateProject = useUpdateWorkProject(project.id);
  const capacity = project.workload_capacity ?? 10;
  const unit = project.sprints_enabled !== false ? 'story points' : 'tasks';
  return (
    <div className={cx(styles.card, styles.toggleCard)}>
      <div>
        <h3 className={styles.cardTitle} id="settings-capacity-title">
          Weekly capacity
        </h3>
        <p className={styles.sectionHint}>
          The Workload view flags anyone with more than this many {unit} due in a week.
        </p>
      </div>
      <input
        key={capacity}
        type="number"
        min={1}
        max={500}
        className={cx(styles.formInput, styles.capacityInput)}
        defaultValue={capacity}
        disabled={!canEdit || updateProject.isPending}
        aria-labelledby="settings-capacity-title"
        onBlur={(e) => {
          const next = Math.round(Number(e.target.value));
          if (!Number.isFinite(next) || next < 1 || next > 500) {
            e.target.value = String(capacity);
            showToast('Capacity must be between 1 and 500.', 'error');
            return;
          }
          if (next !== capacity) updateProject.mutate({ workload_capacity: next });
        }}
      />
    </div>
  );
};

// ─── Timesheet link ──────────────────────────────────────────────────────────

/**
 * Links the board to a client project. Time logged on a task then also lands
 * on the person's timesheet as a draft entry ("KEY-12 Title") for that project.
 */
const TimesheetLink = ({ project, canEdit }: { project: WorkProject; canEdit: boolean }) => {
  const updateProject = useUpdateWorkProject(project.id);
  const { data: clientProjects = [], isLoading, isError } = useWorkClientProjects();
  const linkedId = project.client_project_id ?? '';
  const linked = clientProjects.find((p) => p.id === linkedId);
  const label = (p: { name: string; client_name: string | null }) =>
    p.client_name ? `${p.client_name} · ${p.name}` : p.name;

  return (
    <div className={styles.card}>
      <h3 className={styles.cardTitle}>Timesheet</h3>
      <p className={styles.sectionHint}>
        Pick a client project and time logged on tasks here is added to the person&apos;s timesheet
        as a draft for that project, ready to submit. Removing a time entry removes its draft too.
      </p>
      {canEdit ? (
        <label className={styles.formField}>
          <span className={styles.formLabel}>Client project</span>
          <select
            className={styles.formInput}
            value={linkedId}
            disabled={isLoading || updateProject.isPending}
            onChange={(e) => updateProject.mutate({ client_project_id: e.target.value || null })}
          >
            <option value="">Not linked — time stays in WORK</option>
            {linkedId && !linked && !isLoading && (
              <option value={linkedId}>Linked project (no longer available)</option>
            )}
            {clientProjects.map((p) => (
              <option key={p.id} value={p.id}>
                {label(p)}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <p>{linked ? label(linked) : <span className={styles.muted}>Not linked</span>}</p>
      )}
      {isError && <p className={styles.formError}>Client projects could not be loaded.</p>}
      <p className={styles.smallNote}>
        Only people on the client project&apos;s team get timesheet entries.
      </p>
    </div>
  );
};

// ─── Section ─────────────────────────────────────────────────────────────────

export const GeneralSection = ({ projectId }: { projectId: string }) => {
  const navigate = useNavigate();
  const { board, memberById } = useWorkBoard(projectId);
  const { canEdit, canDelete } = useWorkPermissions();
  const deleteProject = useDeleteWorkProject();
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmKey, setConfirmKey] = useState('');

  if (!board) return null;

  const { project } = board;
  const inboundUrl = project.inbound_email_token
    ? `${envVars.BRELLO_BASE_API}/work/inbound-email/${project.inbound_email_token}`
    : null;

  async function handleCopy() {
    if (!inboundUrl) return;
    try {
      await navigator.clipboard.writeText(inboundUrl);
      showToast('Webhook URL copied', 'success');
    } catch {
      showToast('Could not copy — select the URL and copy it manually.', 'error');
    }
  }

  function closeDelete() {
    setIsDeleting(false);
    setConfirmKey('');
  }

  function handleDelete() {
    deleteProject.mutate(project.id, {
      onSuccess: () => {
        closeDelete();
        void navigate('/work', { replace: true });
      },
    });
  }

  return (
    <section aria-labelledby="settings-general-title" className={styles.stack}>
      <header className={styles.sectionHeader}>
        <div>
          <h2 id="settings-general-title" className={styles.sectionTitle}>
            General
          </h2>
          <p className={styles.sectionHint}>Created {formatLongDate(project.created_at) || '—'}.</p>
        </div>
      </header>

      {canEdit ? (
        // Remount after each save so the form starts from the saved values
        <ProjectDetailsForm
          key={project.updated_at}
          project={project}
          members={board.teamMembers}
        />
      ) : (
        <ProjectDetailsReadOnly project={project} owner={memberById.get(project.owner_id)} />
      )}

      <TaskKeySetting
        key={project.key_prefix}
        project={project}
        canEdit={canEdit}
        taskCount={board.tasks.length}
      />

      <SprintsToggle project={project} canEdit={canEdit} />

      <CapacitySetting project={project} canEdit={canEdit} />

      <TimesheetLink project={project} canEdit={canEdit} />

      <div className={styles.card}>
        <h3 className={styles.cardTitle}>Email intake</h3>
        <p className={styles.sectionHint}>
          Send a POST request with <code className={styles.code}>subject</code>,{' '}
          <code className={styles.code}>body</code> and <code className={styles.code}>from</code> to
          this URL — for example from your mail provider&apos;s inbound webhook — and it becomes an
          intake request in this project.
        </p>
        {inboundUrl ? (
          <div className={styles.copyRow}>
            <input
              className={styles.copyInput}
              value={inboundUrl}
              readOnly
              aria-label="Inbound email webhook URL"
              onFocus={(e) => e.currentTarget.select()}
            />
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => void handleCopy()}
            >
              <Copy size={14} aria-hidden />
              Copy
            </button>
          </div>
        ) : (
          <p className={styles.muted}>This project has no intake token.</p>
        )}
        <p className={styles.smallNote}>
          Anyone with this URL can create requests. Share it carefully.
        </p>
      </div>

      {canDelete && (
        <div className={cx(styles.card, styles.dangerCard)}>
          <div>
            <h3 className={styles.cardTitle}>Delete project</h3>
            <p className={styles.sectionHint}>
              The project, its board and its email intake address stop working for everyone.
            </p>
          </div>
          <button
            type="button"
            className={cx(styles.secondaryButton, styles.dangerOutline)}
            onClick={() => setIsDeleting(true)}
          >
            Delete project
          </button>
        </div>
      )}

      <ConfirmDialog
        isOpen={isDeleting}
        title={`Delete ${project.name}?`}
        confirmLabel="Delete project"
        confirmDisabled={confirmKey.trim().toUpperCase() !== project.key_prefix.toUpperCase()}
        isLoading={deleteProject.isPending}
        onClose={closeDelete}
        onConfirm={handleDelete}
        description={
          <div className={styles.stack}>
            <p>
              All {project.key_prefix} tasks, sprints, docs and automations will no longer be
              reachable, and the email intake URL stops accepting requests.
            </p>
            <label className={styles.formField}>
              <span className={styles.formLabel}>
                Type <code className={styles.code}>{project.key_prefix}</code> to confirm
              </span>
              <input
                className={styles.formInput}
                value={confirmKey}
                onChange={(e) => setConfirmKey(e.target.value)}
                autoComplete="off"
              />
            </label>
          </div>
        }
      />
    </section>
  );
};
