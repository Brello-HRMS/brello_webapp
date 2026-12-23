import { useEffect, useMemo, useState } from 'react';
import { Lock, Pencil, Trash2 } from 'lucide-react';

import { MarkdownEditor } from '../../../../components/common/MarkdownEditor/MarkdownEditor';
import { Button } from '../../../../components/ui/Button/Button';
import {
  useAddWorkComment,
  useDeleteWorkComment,
  useUpdateWorkComment,
} from '../../hooks/useWorkTaskDetail';
import { useWorkPermissions } from '../../hooks/useWorkPermissions';
import { WarningModal } from '../../../../components/common/WarningModal/WarningModal';
import { getAuthUser } from '../../../../utils/authUtils';
import { cx } from '../../utils/cx';
import { formatRelative, formatLongDate } from '../../utils/workFormat';
import { MemberAvatar } from '../shared/WorkBadges';
import {
  mentionsForDisplay,
  toEditableText,
  toStoredBody,
  type MentionMap,
} from '../../utils/mentions';

import { MentionTextarea } from './MentionTextarea';
import styles from './TaskDrawer.module.scss';

import type {
  WorkActivity,
  WorkComment,
  WorkTeamMember,
  WorkWorkflowStatus,
} from '../../types/workTypes';

interface TaskActivityProps {
  taskId: string;
  comments: WorkComment[];
  activities: WorkActivity[];
  memberById: Map<string, WorkTeamMember>;
  statusById: Map<string, WorkWorkflowStatus>;
}

type Tab = 'comments' | 'history';

/** True when the comment was saved again after it was posted */
const wasEdited = (c: WorkComment) =>
  !!c.updated_at && new Date(c.updated_at).getTime() - new Date(c.created_at).getTime() > 1000;

export const TaskActivity = ({
  taskId,
  comments,
  activities,
  memberById,
  statusById,
}: TaskActivityProps) => {
  const [tab, setTab] = useState<Tab>('comments');
  const [body, setBody] = useState('');
  const [bodyMentions, setBodyMentions] = useState<MentionMap>(() => new Map());
  const [isInternal, setIsInternal] = useState(false);
  const addComment = useAddWorkComment(taskId);
  const updateComment = useUpdateWorkComment(taskId);
  const deleteComment = useDeleteWorkComment(taskId);
  const { canEdit, canDelete } = useWorkPermissions();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editBody, setEditBody] = useState('');
  const [editMentions, setEditMentions] = useState<MentionMap>(() => new Map());
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const me = getAuthUser();

  // The shared Modal ignores Escape; handle it here, before the drawer's own
  // Escape listener, so it closes only this dialog.
  useEffect(() => {
    if (!deletingId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      setDeletingId(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [deletingId]);

  const meMember = me ? memberById.get(me.id) : undefined;
  // Everyone but me can be mentioned
  const mentionable = useMemo(
    () => [...memberById.values()].filter((m) => m.id !== me?.id),
    [memberById, me?.id],
  );

  const orderedComments = useMemo(
    () => [...comments].sort((a, b) => b.created_at.localeCompare(a.created_at)),
    [comments],
  );

  function handlePost() {
    const text = body.trim();
    if (!text) return;
    addComment.mutate(
      { body: toStoredBody(text, bodyMentions), is_internal: isInternal },
      {
        onSuccess: () => {
          setBody('');
          setBodyMentions(new Map());
          setIsInternal(false);
        },
      },
    );
  }

  function startEdit(c: WorkComment) {
    const { text, mentions } = toEditableText(c.body);
    setEditingId(c.id);
    setEditBody(text);
    setEditMentions(mentions);
  }

  function handleSaveEdit() {
    const text = editBody.trim();
    if (!editingId || !text) return;
    updateComment.mutate(
      { commentId: editingId, body: toStoredBody(text, editMentions) },
      { onSuccess: () => setEditingId(null) },
    );
  }

  /** Turns an activity row into a readable sentence fragment */
  function describe(a: WorkActivity): React.ReactNode {
    const name = (id: string | null) => (id ? (memberById.get(id)?.name ?? 'someone') : 'nobody');
    const status = (id: string | null) =>
      id ? (statusById.get(id)?.name ?? 'a removed status') : '—';
    switch (a.action) {
      case 'CREATED':
        return 'created this item';
      case 'COMMENTED':
        return 'commented';
      case 'DELETED':
        return 'deleted this item';
      case 'RESTORED':
        return 'restored this item';
      case 'AUTOMATION_STATUS_CHANGED':
        return (
          <>
            — automation <strong>{a.description ?? 'rule'}</strong> moved this from{' '}
            <strong>{status(a.old_value)}</strong> to <strong>{status(a.new_value)}</strong>
          </>
        );
      case 'AUTOMATION_FLAGGED':
        return (
          <>
            — automation <strong>{a.description ?? 'rule'}</strong> flagged this
          </>
        );
      case 'COMMENT_EDITED':
        return 'edited a comment';
      case 'COMMENT_DELETED':
        return 'deleted a comment';
      case 'STATUS_CHANGED':
        return (
          <>
            changed status from <strong>{status(a.old_value)}</strong> to{' '}
            <strong>{status(a.new_value)}</strong>
          </>
        );
      case 'ASSIGNEE_CHANGED':
        return a.new_value ? (
          <>
            assigned this to <strong>{name(a.new_value)}</strong>
          </>
        ) : (
          'removed the assignee'
        );
      default:
        return a.field_name ? `updated ${a.field_name.replace(/_/g, ' ')}` : a.action.toLowerCase();
    }
  }

  return (
    <section className={styles.section} aria-label="Activity">
      <div className={styles.activityTabs} role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'comments'}
          className={cx(styles.activityTab, tab === 'comments' && styles.activityTabActive)}
          onClick={() => setTab('comments')}
        >
          Comments {comments.length > 0 && <span className={styles.count}>{comments.length}</span>}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'history'}
          className={cx(styles.activityTab, tab === 'history' && styles.activityTabActive)}
          onClick={() => setTab('history')}
        >
          History
        </button>
      </div>

      {tab === 'comments' ? (
        <>
          <div className={styles.composer}>
            <MemberAvatar
              member={
                meMember ??
                (me
                  ? { id: me.id, name: `${me.first_name} ${me.last_name}`, email: me.email }
                  : null)
              }
              size="md"
            />
            <div className={styles.composerBody}>
              <MentionTextarea
                value={body}
                onChange={setBody}
                members={mentionable}
                onMention={(name, id) => setBodyMentions((m) => new Map(m).set(name, id))}
                placeholder="Add a comment… Type @ to mention someone"
                aria-label="Comment"
                rows={body ? 4 : 2}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') handlePost();
                }}
              />
              {body && (
                <div className={styles.composerActions}>
                  <label className={styles.internalToggle}>
                    <input
                      type="checkbox"
                      checked={isInternal}
                      onChange={(e) => setIsInternal(e.target.checked)}
                    />
                    <Lock size={12} aria-hidden /> Internal note
                  </label>
                  <Button size="sm" onClick={handlePost} isLoading={addComment.isPending}>
                    Comment
                  </Button>
                </div>
              )}
            </div>
          </div>

          {orderedComments.length === 0 ? (
            <p className={styles.muted}>No comments yet. Start the conversation.</p>
          ) : (
            <ul className={styles.commentList}>
              {orderedComments.map((c) => {
                const author = memberById.get(c.author_id);
                const isMine = !!me && c.author_id === me.id;
                const isEditing = editingId === c.id;
                return (
                  <li
                    key={c.id}
                    className={cx(styles.comment, c.is_internal && styles.commentInternal)}
                  >
                    <MemberAvatar member={author} size="md" />
                    <div className={styles.commentBody}>
                      <div className={styles.commentMeta}>
                        <strong>{author?.name ?? 'Former member'}</strong>
                        <span title={formatLongDate(c.created_at)}>
                          {formatRelative(c.created_at)}
                        </span>
                        {wasEdited(c) && <span title={formatLongDate(c.updated_at)}>(edited)</span>}
                        {c.is_internal && (
                          <span className={styles.internalBadge}>
                            <Lock size={11} aria-hidden /> Internal
                          </span>
                        )}
                        {isMine && !isEditing && (
                          <span className={styles.commentActions}>
                            {canEdit && (
                              <button
                                type="button"
                                className={styles.iconButtonSm}
                                onClick={() => startEdit(c)}
                                aria-label="Edit comment"
                                title="Edit"
                              >
                                <Pencil size={12} />
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                className={styles.iconButtonSm}
                                onClick={() => setDeletingId(c.id)}
                                aria-label="Delete comment"
                                title="Delete"
                              >
                                <Trash2 size={12} />
                              </button>
                            )}
                          </span>
                        )}
                      </div>
                      {isEditing ? (
                        <div className={styles.composerBody}>
                          <MentionTextarea
                            value={editBody}
                            onChange={setEditBody}
                            members={mentionable}
                            onMention={(name, id) =>
                              setEditMentions((m) => new Map(m).set(name, id))
                            }
                            aria-label="Edit comment"
                            rows={4}
                            autoFocus
                            onKeyDown={(e) => {
                              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') handleSaveEdit();
                              if (e.key === 'Escape') {
                                e.stopPropagation();
                                setEditingId(null);
                              }
                            }}
                          />
                          <div className={styles.composerActions}>
                            <span />
                            <span className={styles.commentEditButtons}>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setEditingId(null)}
                              >
                                Cancel
                              </Button>
                              <Button
                                size="sm"
                                onClick={handleSaveEdit}
                                disabled={
                                  !editBody.trim() ||
                                  toStoredBody(editBody.trim(), editMentions) === c.body
                                }
                                isLoading={updateComment.isPending}
                              >
                                Save
                              </Button>
                            </span>
                          </div>
                        </div>
                      ) : (
                        <MarkdownEditor value={mentionsForDisplay(c.body)} previewOnly />
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      ) : activities.length === 0 ? (
        <p className={styles.muted}>No history yet.</p>
      ) : (
        <ol className={styles.history}>
          {activities.map((a) => (
            <li key={a.id}>
              <MemberAvatar member={memberById.get(a.actor_id)} size="xs" />
              <span>
                <strong>{memberById.get(a.actor_id)?.name ?? 'Someone'}</strong> {describe(a)}
              </span>
              <time dateTime={a.created_at} title={formatLongDate(a.created_at)}>
                {formatRelative(a.created_at)}
              </time>
            </li>
          ))}
        </ol>
      )}

      <WarningModal
        isOpen={!!deletingId}
        onClose={() => setDeletingId(null)}
        title="Delete this comment?"
        description="It is removed for everyone. The task history keeps a note that a comment was deleted."
        actionLabel="Delete"
        actionVariant="danger"
        onAction={() => {
          if (deletingId) deleteComment.mutate(deletingId);
          setDeletingId(null);
        }}
      />
    </section>
  );
};
