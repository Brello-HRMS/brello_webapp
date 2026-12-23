import type { WorkSpacePage } from '../../types/workTypes';

export interface DocTreeNode {
  page: WorkSpacePage;
  children: DocTreeNode[];
}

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
    nodes.sort((a, b) => a.page.title.localeCompare(b.page.title));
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
