import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragMoveEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { BadgeCheck, ChevronRight, FileText, Plus, Search } from 'lucide-react';

import { cx } from '../../utils/cx';

import {
  filterDocTree,
  moveForDrop,
  subtreeIds,
  zoneFromPointer,
  type DocTreeNode,
  type DropZone,
  type PageMove,
} from './docTreeUtils';
import styles from './Docs.module.scss';

import type { WorkSpacePage } from '../../types/workTypes';

interface DocsTreeProps {
  tree: DocTreeNode[];
  pages: WorkSpacePage[];
  selectedId: string | null;
  expandedIds: Set<string>;
  canCreate: boolean;
  /** Pages can be dragged to a new place */
  canMove: boolean;
  isCreating: boolean;
  onSelect: (pageId: string) => void;
  onToggle: (pageId: string) => void;
  onExpand: (pageId: string) => void;
  onCreate: (parentId: string | null) => void;
  onMove: (pageId: string, move: PageMove) => void;
}

/** Droppable id for the space under the tree: dropping there moves a page to the top level */
const ROOT_DROP = '__docs-root__';
/** Hovering over the middle of a collapsed page this long opens it */
const EXPAND_DELAY = 600;

interface DropTarget {
  targetId: string | null;
  zone: DropZone;
}

export const DocsTree = ({
  tree,
  pages,
  selectedId,
  expandedIds,
  canCreate,
  canMove,
  isCreating,
  onSelect,
  onToggle,
  onExpand,
  onCreate,
  onMove,
}: DocsTreeProps) => {
  const [query, setQuery] = useState('');
  const filtered = filterDocTree(tree, query);
  const isSearching = query.trim().length > 0;

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  const [dragId, setDragId] = useState<string | null>(null);
  const [drop, setDrop] = useState<DropTarget | null>(null);
  const startY = useRef(0);
  const expandTimer = useRef<number | undefined>(undefined);
  const expandTarget = useRef<string | null>(null);

  const pageById = useMemo(() => new Map(pages.map((p) => [p.id, p])), [pages]);
  const hasChildren = useMemo(
    () => new Set(pages.map((p) => p.parent_page_id).filter(Boolean) as string[]),
    [pages],
  );
  const blocked = useMemo(
    () => (dragId ? subtreeIds(pages, dragId) : new Set<string>()),
    [pages, dragId],
  );

  useEffect(() => () => window.clearTimeout(expandTimer.current), []);

  function scheduleExpand(targetId: string | null) {
    if (expandTarget.current === targetId) return;
    window.clearTimeout(expandTimer.current);
    expandTarget.current = targetId;
    if (targetId) expandTimer.current = window.setTimeout(() => onExpand(targetId), EXPAND_DELAY);
  }

  function resetDrag() {
    setDragId(null);
    setDrop(null);
    scheduleExpand(null);
  }

  function handleDragStart(event: DragStartEvent) {
    setDragId(String(event.active.id));
    startY.current = (event.activatorEvent as PointerEvent).clientY ?? 0;
  }

  function handleDragMove({ over, delta }: DragMoveEvent) {
    let next: DropTarget | null = null;
    if (over?.id === ROOT_DROP) next = { targetId: null, zone: 'after' };
    else if (over && !blocked.has(String(over.id))) {
      const pointerY = startY.current + delta.y;
      next = {
        targetId: String(over.id),
        zone: zoneFromPointer(pointerY, over.rect.top, over.rect.height),
      };
    }
    setDrop((prev) =>
      prev?.targetId === next?.targetId && prev?.zone === next?.zone ? prev : next,
    );
    const id = next?.targetId;
    scheduleExpand(
      next?.zone === 'inside' && id && hasChildren.has(id) && !expandedIds.has(id) ? id : null,
    );
  }

  function handleDragEnd({ active }: DragEndEvent) {
    const pageId = String(active.id);
    const target = drop;
    resetDrag();
    if (!target) return;
    const move = moveForDrop(pages, pageId, target.targetId, target.zone);
    const page = pageById.get(pageId);
    if (!move || !page) return;
    const sameParent = (page.parent_page_id ?? null) === move.parent_page_id;
    if (sameParent && (page.position ?? 0) === move.position) return;
    onMove(pageId, move);
    if (target.zone === 'inside' && target.targetId) onExpand(target.targetId);
  }

  const renderNodes = (nodes: DocTreeNode[], depth: number) => (
    <ul className={styles.treeList} role={depth === 0 ? 'tree' : 'group'}>
      {nodes.map((node) => {
        const { page } = node;
        const expanded = isSearching || expandedIds.has(page.id);
        return (
          <TreeRow
            key={page.id}
            page={page}
            depth={depth}
            hasChildren={node.children.length > 0}
            expanded={expanded}
            selected={page.id === selectedId}
            canCreate={canCreate}
            canMove={canMove}
            isCreating={isCreating}
            dropZone={drop?.targetId === page.id ? drop.zone : null}
            onSelect={onSelect}
            onToggle={onToggle}
            onCreate={onCreate}
          >
            {node.children.length > 0 && expanded && renderNodes(node.children, depth + 1)}
          </TreeRow>
        );
      })}
    </ul>
  );

  const dragged = dragId ? pageById.get(dragId) : undefined;

  return (
    <aside className={styles.treePane} aria-label="Pages">
      <div className={styles.treeHeader}>
        <span className={styles.treeTitle}>Pages</span>
        {canCreate && (
          <button
            type="button"
            className={styles.newPage}
            onClick={() => onCreate(null)}
            disabled={isCreating}
          >
            <Plus size={14} aria-hidden />
            New page
          </button>
        )}
      </div>
      <label className={styles.treeSearch}>
        <Search size={14} aria-hidden />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter pages"
          aria-label="Filter pages"
        />
      </label>
      <DndContext
        sensors={sensors}
        collisionDetection={pointerWithin}
        onDragStart={handleDragStart}
        onDragMove={handleDragMove}
        onDragEnd={handleDragEnd}
        onDragCancel={resetDrag}
      >
        <nav className={styles.treeScroll}>
          {filtered.length ? (
            renderNodes(filtered, 0)
          ) : (
            <p className={styles.treeEmpty}>No pages match “{query}”.</p>
          )}
          {canMove && (
            <RootDropZone active={!!dragId} highlighted={!!dragId && drop?.targetId === null} />
          )}
        </nav>
        <DragOverlay dropAnimation={null}>
          {dragged && (
            <div className={styles.treeDragOverlay}>
              <FileText size={14} aria-hidden />
              <span>{dragged.title || 'Untitled'}</span>
            </div>
          )}
        </DragOverlay>
      </DndContext>
      {canMove && (
        <p className={styles.treeHint}>Drag pages to reorder them or nest one inside another.</p>
      )}
    </aside>
  );
};

interface TreeRowProps {
  page: WorkSpacePage;
  depth: number;
  hasChildren: boolean;
  expanded: boolean;
  selected: boolean;
  canCreate: boolean;
  canMove: boolean;
  isCreating: boolean;
  dropZone: DropZone | null;
  onSelect: (pageId: string) => void;
  onToggle: (pageId: string) => void;
  onCreate: (parentId: string | null) => void;
  children?: ReactNode;
}

const TreeRow = ({
  page,
  depth,
  hasChildren,
  expanded,
  selected,
  canCreate,
  canMove,
  isCreating,
  dropZone,
  onSelect,
  onToggle,
  onCreate,
  children,
}: TreeRowProps) => {
  const drag = useDraggable({ id: page.id, disabled: !canMove });
  const dropArea = useDroppable({ id: page.id, disabled: !canMove });

  return (
    <li role="treeitem" aria-expanded={hasChildren ? expanded : undefined} aria-selected={selected}>
      <div
        ref={(el) => {
          drag.setNodeRef(el);
          dropArea.setNodeRef(el);
        }}
        className={cx(
          styles.treeRow,
          selected && styles.treeRowActive,
          canMove && styles.treeRowDraggable,
          drag.isDragging && styles.treeRowDragging,
          dropZone === 'before' && styles.dropBefore,
          dropZone === 'after' && styles.dropAfter,
          dropZone === 'inside' && styles.dropInside,
        )}
        style={{ paddingLeft: `${0.375 + depth * 0.875}rem` }}
        {...drag.listeners}
      >
        <button
          type="button"
          className={cx(styles.treeChevron, !hasChildren && styles.treeChevronHidden)}
          onClick={() => onToggle(page.id)}
          aria-label={expanded ? `Collapse ${page.title}` : `Expand ${page.title}`}
          tabIndex={hasChildren ? 0 : -1}
        >
          <ChevronRight size={14} className={expanded ? styles.rotated : undefined} />
        </button>
        <button type="button" className={styles.treeLabel} onClick={() => onSelect(page.id)}>
          <FileText size={14} aria-hidden />
          <span>{page.title || 'Untitled'}</span>
          {page.is_verified && (
            <BadgeCheck size={13} className={styles.verifiedIcon} aria-label="Verified" />
          )}
        </button>
        {canCreate && (
          <button
            type="button"
            className={styles.treeAdd}
            onClick={() => onCreate(page.id)}
            disabled={isCreating}
            aria-label={`Add a page inside ${page.title}`}
            title="Add child page"
          >
            <Plus size={14} />
          </button>
        )}
      </div>
      {children}
    </li>
  );
};

const RootDropZone = ({ active, highlighted }: { active: boolean; highlighted: boolean }) => {
  const { setNodeRef } = useDroppable({ id: ROOT_DROP });
  return (
    <div
      ref={setNodeRef}
      className={cx(
        styles.rootDrop,
        active && styles.rootDropActive,
        highlighted && styles.rootDropOver,
      )}
    >
      {active && 'Drop here to move to the top level'}
    </div>
  );
};
