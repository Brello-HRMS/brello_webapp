import type { WorkSpacePage } from '../../types/workTypes';

export interface DocTreeNode {
  page: WorkSpacePage;
  children: DocTreeNode[];
}

/** Pages order by their saved position, then title (pages from before ordering existed share 0) */
export const comparePages = (a: WorkSpacePage, b: WorkSpacePage) =>
  (a.position ?? 0) - (b.position ?? 0) || a.title.localeCompare(b.title);

/** Builds a nested tree from parent_page_id. Orphans (missing parent) become roots. */
export const buildDocTree = (pages: WorkSpacePage[]): DocTreeNode[] => {
  const byId = new Map<string, DocTreeNode>();
  pages.forEach((page) => byId.set(page.id, { page, children: [] }));

  const roots: DocTreeNode[] = [];
  byId.forEach((node) => {
    const parent = node.page.parent_page_id ? byId.get(node.page.parent_page_id) : undefined;
    if (parent && parent !== node) parent.children.push(node);
    else roots.push(node);
  });

  const sortNodes = (nodes: DocTreeNode[]) => {
    nodes.sort((a, b) => comparePages(a.page, b.page));
    nodes.forEach((n) => sortNodes(n.children));
  };
  sortNodes(roots);
  return roots;
};

/**
 * Keeps nodes whose title matches the query, plus their ancestors so the
 * match stays reachable in the tree.
 */
export const filterDocTree = (nodes: DocTreeNode[], query: string): DocTreeNode[] => {
  const q = query.trim().toLowerCase();
  if (!q) return nodes;
  return nodes.flatMap((node) => {
    const children = filterDocTree(node.children, q);
    if (node.page.title.toLowerCase().includes(q) || children.length) {
      return [{ page: node.page, children }];
    }
    return [];
  });
};

/** Ids of every ancestor of a page, used to auto-expand the selected page's branch */
export const ancestorIds = (pages: WorkSpacePage[], pageId: string | null): string[] => {
  const byId = new Map(pages.map((p) => [p.id, p]));
  const ids: string[] = [];
  let current = pageId ? byId.get(pageId) : undefined;
  const guard = new Set<string>();
  while (current?.parent_page_id && !guard.has(current.id)) {
    guard.add(current.id);
    ids.push(current.parent_page_id);
    current = byId.get(current.parent_page_id);
  }
  return ids;
};

/** Where a dragged page lands relative to the row it is dropped on */
export type DropZone = 'before' | 'inside' | 'after';

/** Ids of a page and everything nested under it — places it cannot be dropped */
export const subtreeIds = (pages: WorkSpacePage[], pageId: string): Set<string> => {
  const ids = new Set([pageId]);
  let grew = true;
  while (grew) {
    grew = false;
    pages.forEach((p) => {
      if (p.parent_page_id && ids.has(p.parent_page_id) && !ids.has(p.id)) {
        ids.add(p.id);
        grew = true;
      }
    });
  }
  return ids;
};

/** Top quarter drops before the row, bottom quarter after it, the middle inside it */
export const zoneFromPointer = (pointerY: number, rowTop: number, rowHeight: number): DropZone => {
  const ratio = (pointerY - rowTop) / Math.max(rowHeight, 1);
  if (ratio < 0.25) return 'before';
  if (ratio > 0.75) return 'after';
  return 'inside';
};

export interface PageMove {
  parent_page_id: string | null;
  position: number;
}

/**
 * New parent and position for dropping `draggedId` on `targetId` (or on the
 * empty space below the tree when targetId is null). Positions are fractional,
 * so only the moved page changes. Returns null for a drop that is not allowed.
 */
export const moveForDrop = (
  pages: WorkSpacePage[],
  draggedId: string,
  targetId: string | null,
  zone: DropZone,
): PageMove | null => {
  const siblingsOf = (parentId: string | null) =>
    pages
      .filter((p) => (p.parent_page_id ?? null) === parentId && p.id !== draggedId)
      .sort(comparePages);
  const endOf = (parentId: string | null): PageMove => {
    const list = siblingsOf(parentId);
    const last = list[list.length - 1];
    return { parent_page_id: parentId, position: (last?.position ?? 0) + 1 };
  };

  if (targetId === null) return endOf(null);
  if (subtreeIds(pages, draggedId).has(targetId)) return null;
  const target = pages.find((p) => p.id === targetId);
  if (!target) return null;
  if (zone === 'inside') return endOf(target.id);

  const parentId = target.parent_page_id ?? null;
  const list = siblingsOf(parentId);
  const index = list.findIndex((p) => p.id === target.id);
  const neighbour = zone === 'before' ? list[index - 1] : list[index + 1];
  const here = target.position ?? 0;
  if (!neighbour)
    return { parent_page_id: parentId, position: here + (zone === 'before' ? -1 : 1) };
  const there = neighbour.position ?? 0;
  // Pages that never got distinct positions sit together; step away from the target instead
  const position = there === here ? here + (zone === 'before' ? -0.5 : 0.5) : (here + there) / 2;
  return { parent_page_id: parentId, position };
};
