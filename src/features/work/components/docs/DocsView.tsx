import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BookOpen } from 'lucide-react';

import { Button } from '../../../../components/ui/Button/Button';
import { useWorkBoard } from '../../hooks/useWorkBoard';
import { useWorkPermissions } from '../../hooks/useWorkPermissions';
import {
  useCreateWorkPage,
  useDeleteWorkPage,
  useMoveWorkPage,
  useWorkPages,
} from '../../hooks/useWorkProjectResources';
import { WarningModal } from '../../../../components/common/WarningModal/WarningModal';
import { useWorkProjectContext } from '../layout/workOutletContext';
import { WorkEmptyState, WorkErrorState, WorkSkeleton } from '../shared/WorkStates';

import { DocPage } from './DocPage';
import { DocsTree } from './DocsTree';
import { ancestorIds, buildDocTree, comparePages } from './docTreeUtils';
import styles from './Docs.module.scss';

export const DocsView = () => {
  const { projectId } = useWorkProjectContext();
  const { memberById } = useWorkBoard(projectId);
  const { data: pages = [], isLoading, isError, refetch } = useWorkPages(projectId);
  const createPage = useCreateWorkPage(projectId);
  const deletePage = useDeleteWorkPage(projectId);
  const movePage = useMoveWorkPage(projectId);
  const { canCreate, canEdit, canDelete } = useWorkPermissions();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();

  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());
  const [justCreatedId, setJustCreatedId] = useState<string | null>(null);

  const tree = useMemo(() => buildDocTree(pages), [pages]);
  const requestedId = searchParams.get('page');
  const selected = pages.find((p) => p.id === requestedId) ?? tree[0]?.page ?? null;

  // Every node is expanded unless the user collapsed it; the selected branch is always open
  const expandedIds = useMemo(() => {
    const forced = new Set(ancestorIds(pages, selected?.id ?? null));
    return new Set(pages.map((p) => p.id).filter((id) => forced.has(id) || !collapsedIds.has(id)));
  }, [pages, collapsedIds, selected?.id]);

  const selectPage = (pageId: string) => {
    if (pageId === selected?.id) return;
    // The open page saves its own edits when it unmounts
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('page', pageId);
        return next;
      },
      { replace: true },
    );
  };

  const handleCreate = (parentId: string | null) => {
    createPage.mutate(
      { title: 'Untitled page', content: '', parent_page_id: parentId },
      {
        onSuccess: (page) => {
          if (parentId) {
            setCollapsedIds((prev) => {
              const next = new Set(prev);
              next.delete(parentId);
              return next;
            });
          }
          setJustCreatedId(page.id);
          setSearchParams((prev) => {
            const next = new URLSearchParams(prev);
            next.set('page', page.id);
            return next;
          });
        },
      },
    );
  };

  const childPages = useMemo(
    () =>
      selected ? pages.filter((p) => p.parent_page_id === selected.id).sort(comparePages) : [],
    [pages, selected],
  );
  const childCount = childPages.length;
  const ancestors = useMemo(() => {
    const byId = new Map(pages.map((p) => [p.id, p]));
    return ancestorIds(pages, selected?.id ?? null)
      .map((id) => byId.get(id))
      .filter((p): p is NonNullable<typeof p> => !!p)
      .reverse();
  }, [pages, selected?.id]);

  const handleDelete = () => {
    if (!selected) return;
    const { id, parent_page_id: parentId } = selected;
    setConfirmingDelete(false);
    deletePage.mutate(id, {
      onSuccess: () => {
        // Land on the parent, or let the view fall back to the first page
        setSearchParams(
          (prev) => {
            const next = new URLSearchParams(prev);
            if (parentId) next.set('page', parentId);
            else next.delete('page');
            return next;
          },
          { replace: true },
        );
      },
    });
  };

  const expandNode = (pageId: string) =>
    setCollapsedIds((prev) => {
      if (!prev.has(pageId)) return prev;
      const next = new Set(prev);
      next.delete(pageId);
      return next;
    });

  const toggleNode = (pageId: string) =>
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (expandedIds.has(pageId)) next.add(pageId);
      else next.delete(pageId);
      return next;
    });

  if (isLoading) return <WorkSkeleton rows={8} />;
  if (isError) return <WorkErrorState onRetry={() => void refetch()} />;

  if (pages.length === 0) {
    return (
      <WorkEmptyState
        icon={<BookOpen size={32} />}
        title="No docs yet"
        description="Keep specs, decisions, runbooks and meeting notes next to the work they describe."
        action={
          canCreate ? (
            <Button onClick={() => handleCreate(null)} isLoading={createPage.isPending}>
              Create the first page
            </Button>
          ) : undefined
        }
      />
    );
  }

  return (
    <div className={styles.layout}>
      <DocsTree
        tree={tree}
        pages={pages}
        canMove={canEdit}
        onExpand={expandNode}
        onMove={(pageId, move) => movePage.mutate({ pageId, move })}
        selectedId={selected?.id ?? null}
        expandedIds={expandedIds}
        canCreate={canCreate}
        isCreating={createPage.isPending}
        onSelect={selectPage}
        onToggle={toggleNode}
        onCreate={handleCreate}
      />
      {selected ? (
        <DocPage
          key={selected.id}
          projectId={projectId}
          page={selected}
          author={memberById.get(selected.author_id)}
          ancestors={ancestors}
          childPages={childPages}
          canEdit={canEdit}
          autoFocusTitle={selected.id === justCreatedId}
          onSelectPage={selectPage}
          onCreateChild={canCreate ? () => handleCreate(selected.id) : undefined}
          onDelete={canDelete ? () => setConfirmingDelete(true) : undefined}
        />
      ) : (
        <WorkEmptyState title="Select a page" compact />
      )}
      <WarningModal
        isOpen={confirmingDelete && !!selected}
        onClose={() => setConfirmingDelete(false)}
        title={`Delete “${selected?.title ?? ''}”?`}
        description={
          childCount > 0
            ? `Its ${childCount} child ${childCount === 1 ? 'page moves' : 'pages move'} up one level.`
            : 'This cannot be undone.'
        }
        actionLabel="Delete page"
        actionVariant="danger"
        onAction={handleDelete}
      />
    </div>
  );
};

export default DocsView;
