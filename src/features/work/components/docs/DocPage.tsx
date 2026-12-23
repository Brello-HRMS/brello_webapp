import { useEffect, useRef, useState } from 'react';
import { BadgeCheck, Trash2 } from 'lucide-react';

import { Button } from '../../../../components/ui/Button/Button';
import { MarkdownEditor } from '../../../../components/common/MarkdownEditor/MarkdownEditor';
import { useUpdateWorkPage } from '../../hooks/useWorkProjectResources';
import { formatRelative } from '../../utils/workFormat';
import { cx } from '../../utils/cx';
import { MemberAvatar } from '../shared/WorkBadges';

import styles from './Docs.module.scss';

import type { WorkSpacePage, WorkTeamMember } from '../../types/workTypes';

interface DocPageProps {
  projectId: string;
  page: WorkSpacePage;
  author: WorkTeamMember | undefined;
  canEdit: boolean;
  autoFocusTitle: boolean;
  onDirtyChange: (dirty: boolean) => void;
  /** Shown only when the user can delete pages */
  onDelete?: () => void;
}

/** Mount with key={page.id} so drafts reset when switching pages */
export const DocPage = ({
  projectId,
  page,
  author,
  canEdit,
  autoFocusTitle,
  onDirtyChange,
  onDelete,
}: DocPageProps) => {
  const updatePage = useUpdateWorkPage(projectId);
  const [title, setTitle] = useState(page.title);
  const [content, setContent] = useState(page.content ?? '');
  const titleRef = useRef<HTMLInputElement>(null);

  const isDirty = title.trim() !== page.title || content !== (page.content ?? '');
  const canSave = isDirty && title.trim().length > 0 && !updatePage.isPending;

  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    if (autoFocusTitle && canEdit) titleRef.current?.select();
  }, [autoFocusTitle, canEdit]);

  // Warn before closing the tab with unsaved edits
  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  function handleSave() {
    if (!canSave) return;
    updatePage.mutate({ pageId: page.id, payload: { title: title.trim(), content } });
  }

  // Cmd/Ctrl+S saves
  const saveRef = useRef(handleSave);
  useEffect(() => {
    saveRef.current = handleSave;
  });
  useEffect(() => {
    if (!canEdit) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        saveRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canEdit]);

  function handleToggleVerified() {
    updatePage.mutate({ pageId: page.id, payload: { is_verified: !page.is_verified } });
  }

  return (
    <article className={styles.pagePane}>
      <header className={styles.pageHeader}>
        <div className={styles.pageMeta}>
          <MemberAvatar member={author} size="xs" withName />
          <span aria-hidden>·</span>
          <span>Updated {formatRelative(page.updated_at)}</span>
          {page.is_verified && (
            <span className={styles.verifiedBadge}>
              <BadgeCheck size={13} aria-hidden />
              Verified
            </span>
          )}
        </div>
        {(canEdit || onDelete) && (
          <div className={styles.pageActions}>
            {canEdit && isDirty && <span className={styles.unsaved}>Unsaved changes</span>}
            {onDelete && (
              <button
                type="button"
                className={styles.deletePageButton}
                onClick={onDelete}
                aria-label="Delete page"
                title="Delete page"
              >
                <Trash2 size={14} />
              </button>
            )}
            {canEdit && (
              <>
                <button
                  type="button"
                  className={cx(styles.verifyToggle, page.is_verified && styles.verifyToggleOn)}
                  onClick={handleToggleVerified}
                  disabled={updatePage.isPending}
                  aria-pressed={page.is_verified}
                >
                  <BadgeCheck size={14} aria-hidden />
                  {page.is_verified ? 'Verified' : 'Mark verified'}
                </button>
                <Button
                  size="sm"
                  onClick={handleSave}
                  disabled={!canSave}
                  isLoading={updatePage.isPending}
                >
                  Save
                </Button>
              </>
            )}
          </div>
        )}
      </header>

      {canEdit ? (
        <input
          ref={titleRef}
          className={styles.pageTitleInput}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={180}
          placeholder="Page title"
          aria-label="Page title"
          aria-invalid={!title.trim()}
        />
      ) : (
        <h2 className={styles.pageTitle}>{page.title}</h2>
      )}

      <div className={styles.pageBody}>
        {canEdit ? (
          <MarkdownEditor
            value={content}
            onChange={setContent}
            placeholder="Write the page… Markdown is supported."
            height="32rem"
          />
        ) : content ? (
          <MarkdownEditor value={content} previewOnly />
        ) : (
          <p className={styles.emptyContent}>This page has no content yet.</p>
        )}
      </div>
    </article>
  );
};
