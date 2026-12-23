import { useState } from 'react';
import { BadgeCheck, ChevronRight, FileText, Plus, Search } from 'lucide-react';

import { cx } from '../../utils/cx';

import { filterDocTree, type DocTreeNode } from './docTreeUtils';
import styles from './Docs.module.scss';

interface DocsTreeProps {
  tree: DocTreeNode[];
  selectedId: string | null;
  expandedIds: Set<string>;
  canCreate: boolean;
  isCreating: boolean;
  onSelect: (pageId: string) => void;
  onToggle: (pageId: string) => void;
  onCreate: (parentId: string | null) => void;
}

export const DocsTree = ({
  tree,
  selectedId,
  expandedIds,
  canCreate,
  isCreating,
  onSelect,
  onToggle,
  onCreate,
}: DocsTreeProps) => {
  const [query, setQuery] = useState('');
  const filtered = filterDocTree(tree, query);
  const isSearching = query.trim().length > 0;

  const renderNodes = (nodes: DocTreeNode[], depth: number) => (
    <ul className={styles.treeList} role={depth === 0 ? 'tree' : 'group'}>
      {nodes.map((node) => {
        const { page } = node;
        const hasChildren = node.children.length > 0;
        const expanded = isSearching || expandedIds.has(page.id);
        return (
          <li
            key={page.id}
            role="treeitem"
            aria-expanded={hasChildren ? expanded : undefined}
            aria-selected={page.id === selectedId}
          >
            <div
              className={cx(styles.treeRow, page.id === selectedId && styles.treeRowActive)}
              style={{ paddingLeft: `${0.375 + depth * 0.875}rem` }}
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
            {hasChildren && expanded && renderNodes(node.children, depth + 1)}
          </li>
        );
      })}
    </ul>
  );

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
      <nav className={styles.treeScroll}>
        {filtered.length ? (
          renderNodes(filtered, 0)
        ) : (
          <p className={styles.treeEmpty}>No pages match “{query}”.</p>
        )}
      </nav>
    </aside>
  );
};
