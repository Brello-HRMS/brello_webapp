import { useCallback, useEffect, useRef, useState } from 'react';
import { EditorContent, type Editor } from '@tiptap/react';
import {
  AlertCircle,
  BadgeCheck,
  Check,
  ChevronRight,
  Cloud,
  FileText,
  Loader2,
  MoreHorizontal,
  Plus,
} from 'lucide-react';

import { useUpdateWorkPage } from '../../hooks/useWorkProjectResources';
import { formatRelative } from '../../utils/workFormat';
import { cx } from '../../utils/cx';
import { showToast } from '../../../ToastFeature/ShowToast';
import { MemberAvatar } from '../shared/WorkBadges';
import { PickerMenu } from '../shared/PickerMenu';

import { DocToolbar } from './DocToolbar';
import { useDocEditor, type DocStats } from './useDocEditor';
import styles from './Docs.module.scss';

import type { WorkSpacePage, WorkTeamMember } from '../../types/workTypes';

interface DocPageProps {
  projectId: string;
  page: WorkSpacePage;
  author: WorkTeamMember | undefined;
  /** Parent pages, root first, for the breadcrumb */
  ancestors: WorkSpacePage[];
  childPages: WorkSpacePage[];
  canEdit: boolean;
  autoFocusTitle: boolean;
  onSelectPage: (pageId: string) => void;
  /** Shown only when the user can create pages */
  onCreateChild?: () => void;
  /** Shown only when the user can delete pages */
  onDelete?: () => void;
}

type SaveState = 'saved' | 'pending' | 'saving' | 'error';

/** Pause after typing before the page saves itself */
const AUTOSAVE_DELAY = 1200;
const WORDS_PER_MINUTE = 200;

/** Mount with key={page.id} so the editor resets when switching pages */
export const DocPage = ({
  projectId,
  page,
  author,
  ancestors,
  childPages,
  canEdit,
  autoFocusTitle,
  onSelectPage,
  onCreateChild,
  onDelete,
}: DocPageProps) => {
  const updatePage = useUpdateWorkPage(projectId);
  const [title, setTitle] = useState(page.title);
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const [stats, setStats] = useState<DocStats>({ words: 0, headings: [] });
  const titleRef = useRef<HTMLTextAreaElement>(null);

  // Refs so the timer, shortcuts and unmount flush always see the latest values
  const latest = useRef({ title, mutate: updatePage.mutate });
  useEffect(() => {
    latest.current = { title, mutate: updatePage.mutate };
  });
  const savedTitle = useRef(page.title);
  const editVersion = useRef(0);
  const savedVersion = useRef(0);
  const inFlight = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const editorRef = useRef<Editor | null>(null);
  /** Lets a finished save start the next one */
  const saveAgain = useRef<() => void>(() => undefined);

  const pendingPayload = useCallback(() => {
    const payload: { title?: string; content?: string } = {};
    const trimmed = latest.current.title.trim();
    if (trimmed && trimmed !== savedTitle.current) payload.title = trimmed;
    if (editVersion.current !== savedVersion.current && editorRef.current) {
      payload.content = editorRef.current.getMarkdown();
    }
    return payload;
  }, []);

  const save = useCallback(() => {
    window.clearTimeout(timer.current);
    if (inFlight.current) return; // the running save re-checks when it finishes
    const payload = pendingPayload();
    if (payload.title === undefined && payload.content === undefined) {
      setSaveState('saved');
      return;
    }
    const version = editVersion.current;
    inFlight.current = true;
    setSaveState('saving');
    latest.current.mutate(
      { pageId: page.id, payload },
      {
        onSuccess: () => {
          inFlight.current = false;
          savedVersion.current = version;
          if (payload.title) savedTitle.current = payload.title;
          const more = pendingPayload();
          if (more.title !== undefined || more.content !== undefined) {
            setSaveState('pending');
            timer.current = window.setTimeout(() => saveAgain.current(), AUTOSAVE_DELAY);
          } else {
            setSaveState('saved');
          }
        },
        onError: () => {
          inFlight.current = false;
          setSaveState('error');
        },
      },
    );
  }, [page.id, pendingPayload]);

  useEffect(() => {
    saveAgain.current = save;
  }, [save]);

  const scheduleSave = useCallback(() => {
    setSaveState('pending');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(save, AUTOSAVE_DELAY);
  }, [save]);

  const editor = useDocEditor({
    initialValue: page.content ?? '',
    editable: canEdit,
    onReady: (e) => {
      editorRef.current = e;
    },
    onChange: () => {
      editVersion.current += 1;
      scheduleSave();
    },
    onStats: setStats,
  });

  // Save what is left when leaving the page (switching pages or views)
  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      if (inFlight.current) return;
      const trimmed = latest.current.title.trim();
      const payload: { title?: string; content?: string } = {};
      if (trimmed && trimmed !== savedTitle.current) payload.title = trimmed;
      if (editVersion.current !== savedVersion.current && editorRef.current) {
        payload.content = editorRef.current.getMarkdown();
      }
      if (payload.title !== undefined || payload.content !== undefined) {
        latest.current.mutate({ pageId: page.id, payload });
      }
    },
    [page.id],
  );

  useEffect(() => {
    if (autoFocusTitle && canEdit) titleRef.current?.select();
  }, [autoFocusTitle, canEdit]);

  // Warn before closing the tab while a save is outstanding
  useEffect(() => {
    if (saveState === 'saved') return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [saveState]);

  // Cmd/Ctrl+S saves now
  useEffect(() => {
    if (!canEdit) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        save();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canEdit, save]);

  function handleTitleChange(value: string) {
    setTitle(value.replace(/\n/g, ' '));
    scheduleSave();
  }

  function handleToggleVerified() {
    updatePage.mutate({ pageId: page.id, payload: { is_verified: !page.is_verified } });
  }

  function scrollToHeading(index: number) {
    const el = editor.view.dom.querySelectorAll('h1, h2, h3')[index];
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function handleMenu(action: string) {
    if (action === 'child') onCreateChild?.();
    if (action === 'delete') onDelete?.();
    if (action === 'link') {
      void navigator.clipboard.writeText(window.location.href).then(
        () => showToast('Link copied', 'success'),
        () => showToast('Could not copy the link', 'error'),
      );
    }
  }

  const menuOptions = [
    { value: 'link', label: 'Copy link' },
    ...(onCreateChild ? [{ value: 'child', label: 'Add child page' }] : []),
    ...(onDelete ? [{ value: 'delete', label: 'Delete page' }] : []),
  ];
  const readMinutes = Math.max(1, Math.round(stats.words / WORDS_PER_MINUTE));

  return (
    <article className={styles.docCanvas}>
      <div className={styles.docTopBar}>
        <nav className={styles.docCrumbs} aria-label="Page location">
          {ancestors.map((a) => (
            <span key={a.id} className={styles.docCrumb}>
              <button type="button" onClick={() => onSelectPage(a.id)}>
                {a.title || 'Untitled'}
              </button>
              <ChevronRight size={13} aria-hidden />
            </span>
          ))}
          <span className={styles.docCrumbCurrent}>{title.trim() || 'Untitled'}</span>
        </nav>

        <div className={styles.docTopActions}>
          {canEdit && <SaveStatus state={saveState} onRetry={save} />}
          {canEdit ? (
            <button
              type="button"
              className={cx(styles.verifyToggle, page.is_verified && styles.verifyToggleOn)}
              onClick={handleToggleVerified}
              aria-pressed={page.is_verified}
              title={page.is_verified ? 'Remove the verified mark' : 'Mark this page as verified'}
            >
              <BadgeCheck size={14} aria-hidden />
              {page.is_verified ? 'Verified' : 'Verify'}
            </button>
          ) : (
            page.is_verified && (
              <span className={cx(styles.verifyToggle, styles.verifyToggleOn)}>
                <BadgeCheck size={14} aria-hidden />
                Verified
              </span>
            )
          )}
          <PickerMenu
            align="right"
            value={null}
            options={menuOptions}
            onChange={handleMenu}
            ariaLabel="Page actions"
            trigger={() => (
              <span className={styles.docMenuButton} title="More actions">
                <MoreHorizontal size={16} aria-hidden />
              </span>
            )}
          />
        </div>
      </div>

      {canEdit && (
        <div className={styles.toolbarRow}>
          <DocToolbar editor={editor} />
        </div>
      )}

      <div className={styles.docBody}>
        <div className={styles.paper}>
          {canEdit ? (
            <textarea
              ref={titleRef}
              rows={1}
              className={styles.docTitleInput}
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  editor.commands.focus('start');
                }
              }}
              maxLength={180}
              placeholder="Give this page a title"
              aria-label="Page title"
            />
          ) : (
            <h1 className={styles.docTitle}>{page.title}</h1>
          )}

          <div className={styles.byline}>
            <MemberAvatar member={author} size="xs" />
            <span>
              Created by <strong>{author?.name ?? 'someone'}</strong>
            </span>
            <span aria-hidden>·</span>
            <span title={new Date(page.updated_at).toLocaleString()}>
              Last updated {formatRelative(page.updated_at)}
            </span>
            {stats.words > 0 && (
              <>
                <span aria-hidden>·</span>
                <span>{readMinutes} min read</span>
              </>
            )}
          </div>

          <EditorContent editor={editor} className={styles.editorContent} />

          {(childPages.length > 0 || onCreateChild) && (
            <section className={styles.childPages} aria-label="Child pages">
              <h2>Child pages</h2>
              {childPages.length > 0 && (
                <ul>
                  {childPages.map((child) => (
                    <li key={child.id}>
                      <button type="button" onClick={() => onSelectPage(child.id)}>
                        <FileText size={14} aria-hidden />
                        <span>{child.title || 'Untitled'}</span>
                        <small>Updated {formatRelative(child.updated_at)}</small>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {onCreateChild && (
                <button type="button" className={styles.addChild} onClick={onCreateChild}>
                  <Plus size={14} aria-hidden />
                  Add a child page
                </button>
              )}
            </section>
          )}

          <footer className={styles.paperFooter}>
            {stats.words} {stats.words === 1 ? 'word' : 'words'}
          </footer>
        </div>

        {stats.headings.length > 1 && (
          <nav className={styles.outline} aria-label="On this page">
            <p>On this page</p>
            <ul>
              {stats.headings.map((h) => (
                <li key={h.index} style={{ paddingLeft: `${(h.level - 1) * 0.75}rem` }}>
                  <button type="button" onClick={() => scrollToHeading(h.index)}>
                    {h.text}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
    </article>
  );
};

const SaveStatus = ({ state, onRetry }: { state: SaveState; onRetry: () => void }) => {
  if (state === 'error') {
    return (
      <button type="button" className={cx(styles.saveStatus, styles.saveError)} onClick={onRetry}>
        <AlertCircle size={14} aria-hidden />
        Not saved · Retry
      </button>
    );
  }
  return (
    <span className={styles.saveStatus} role="status" aria-live="polite">
      {state === 'saving' && <Loader2 size={14} className={styles.spin} aria-hidden />}
      {state === 'pending' && <Cloud size={14} aria-hidden />}
      {state === 'saved' && <Check size={14} aria-hidden />}
      {state === 'saving' ? 'Saving…' : state === 'pending' ? 'Editing' : 'Saved'}
    </span>
  );
};
