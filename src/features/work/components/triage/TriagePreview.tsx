import { useState } from 'react';
import { Check, ExternalLink, Mail, X } from 'lucide-react';

import { Button } from '../../../../components/ui/Button/Button';
import { MarkdownEditor } from '../../../../components/common/MarkdownEditor/MarkdownEditor';
import { formatLongDate } from '../../utils/workFormat';
import { useWorkSchema } from '../../hooks/useWorkSchema';
import {
  LabelChip,
  MemberAvatar,
  PriorityIcon,
  StatusPill,
  TaskTypeIcon,
} from '../shared/WorkBadges';
import { PickerMenu } from '../shared/PickerMenu';

import { defaultAcceptStatusId, parseIntakeSender, stripIntakeSender } from './triageUtils';
import styles from './Triage.module.scss';

import type {
  WorkTask,
  WorkTaskPriority,
  WorkTeamMember,
  WorkWorkflowStatus,
} from '../../types/workTypes';

export interface AcceptValues {
  status_id: string;
  assignee_id: string | null;
  priority: WorkTaskPriority;
}

interface TriagePreviewProps {
  task: WorkTask;
  statuses: WorkWorkflowStatus[];
  teamMembers: WorkTeamMember[];
  memberById: Map<string, WorkTeamMember>;
  canEdit: boolean;
  canDelete: boolean;
  isAccepting: boolean;
  onAccept: (values: AcceptValues) => void;
  onDecline: () => void;
  onOpen: () => void;
}

/** Mount with key={task.id} so the accept choices reset per item */
export const TriagePreview = ({
  task,
  statuses,
  teamMembers,
  memberById,
  canEdit,
  canDelete,
  isAccepting,
  onAccept,
  onDecline,
  onOpen,
}: TriagePreviewProps) => {
  const schema = useWorkSchema();
  const [statusId, setStatusId] = useState(defaultAcceptStatusId(statuses) ?? '');
  const [assigneeId, setAssigneeId] = useState<string | null>(task.assignee_id);
  const [priority, setPriority] = useState<WorkTaskPriority>(task.priority);

  const sender = parseIntakeSender(task.description);
  const body = stripIntakeSender(task.description);
  const reporter = memberById.get(task.reporter_id);

  return (
    <article className={styles.preview} aria-label={`${task.task_key} preview`}>
      <header className={styles.previewHeader}>
        <span className={styles.previewKey}>
          <TaskTypeIcon type={task.task_type} withLabel />
          <span>{task.task_key}</span>
        </span>
        <button type="button" className={styles.linkButton} onClick={onOpen}>
          <ExternalLink size={14} aria-hidden />
          Open full details
        </button>
      </header>

      <h2 className={styles.previewTitle}>{task.title}</h2>

      <dl className={styles.previewMeta}>
        <div>
          <dt>From</dt>
          <dd>
            {sender ? (
              <span className={styles.sender}>
                <Mail size={13} aria-hidden />
                {sender}
              </span>
            ) : (
              <MemberAvatar member={reporter} size="xs" withName />
            )}
          </dd>
        </div>
        <div>
          <dt>Received</dt>
          <dd>{formatLongDate(task.created_at)}</dd>
        </div>
        {task.labels?.length > 0 && (
          <div>
            <dt>Labels</dt>
            <dd className={styles.labels}>
              {task.labels.map((l) => (
                <LabelChip key={l} label={l} />
              ))}
            </dd>
          </div>
        )}
      </dl>

      <div className={styles.previewBody}>
        {body ? (
          <MarkdownEditor value={body} previewOnly />
        ) : (
          <p className={styles.noDescription}>No description was provided.</p>
        )}
      </div>

      {(canEdit || canDelete) && (
        <footer className={styles.acceptBar}>
          {canEdit && (
            <div className={styles.acceptFields}>
              <span className={styles.acceptLabel}>Accept into</span>
              <PickerMenu
                value={statusId}
                options={statuses.map((s) => ({
                  value: s.id,
                  label: s.name,
                  icon: <span className={styles.dot} style={{ backgroundColor: s.color }} />,
                }))}
                onChange={setStatusId}
                ariaLabel="Status after accepting"
                trigger={() => (
                  <span className={styles.chip}>
                    <StatusPill status={statuses.find((s) => s.id === statusId)} />
                  </span>
                )}
              />
              <PickerMenu
                value={assigneeId}
                searchable
                placeholder="Search people…"
                options={teamMembers.map((m) => ({
                  value: m.id,
                  label: m.name,
                  hint: m.email,
                  icon: <MemberAvatar member={m} size="xs" />,
                }))}
                onChange={setAssigneeId}
                ariaLabel="Assignee after accepting"
                footer={(close) =>
                  assigneeId ? (
                    <button
                      type="button"
                      className={styles.menuAction}
                      onClick={() => {
                        setAssigneeId(null);
                        close();
                      }}
                    >
                      Unassign
                    </button>
                  ) : null
                }
                trigger={() => (
                  <span className={styles.chip}>
                    <MemberAvatar member={memberById.get(assigneeId ?? '')} size="xs" withName />
                  </span>
                )}
              />
              <PickerMenu
                value={priority}
                options={schema.priorityOrder.map((p) => ({
                  value: p,
                  label: schema.priorityMeta(p).label,
                  icon: <PriorityIcon priority={p} />,
                }))}
                onChange={(v) => setPriority(v as WorkTaskPriority)}
                ariaLabel="Priority after accepting"
                trigger={() => (
                  <span className={styles.chip}>
                    <PriorityIcon priority={priority} withLabel />
                  </span>
                )}
              />
            </div>
          )}
          <div className={styles.acceptActions}>
            {canDelete && (
              <Button variant="outline" onClick={onDecline}>
                <X size={15} aria-hidden className={styles.btnIcon} />
                Decline
              </Button>
            )}
            {canEdit && (
              <Button
                isLoading={isAccepting}
                disabled={!statusId}
                onClick={() => onAccept({ status_id: statusId, assignee_id: assigneeId, priority })}
              >
                <Check size={15} aria-hidden className={styles.btnIcon} />
                Accept
              </Button>
            )}
          </div>
        </footer>
      )}
    </article>
  );
};
