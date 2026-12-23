import { useMemo, useState, type FocusEvent, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { matchPath, NavLink, useLocation } from 'react-router-dom';
import { Home, Plus, Search } from 'lucide-react';

import { useWorkProjects } from '../../hooks/useWorkProjects';
import { useWorkPermissions } from '../../hooks/useWorkPermissions';
import { cx } from '../../utils/cx';
import { CreateProjectModal } from '../home/CreateProjectModal';

import styles from './WorkSidebarNav.module.scss';

interface WorkSidebarNavProps {
  isCollapsed: boolean;
}

/** Show a project search once the list gets long */
const SEARCH_THRESHOLD = 8;

interface HoverLabel {
  text: string;
  top: number;
  left: number;
}

/**
 * Left navigation for the WORK app: Home (my work + all projects), then every
 * project. Inbox and settings live in the project header.
 */
export const WorkSidebarNav = ({ isCollapsed }: WorkSidebarNavProps) => {
  const location = useLocation();
  const { data: projects = [], isLoading } = useWorkProjects();
  const { canCreate } = useWorkPermissions();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [hoverLabel, setHoverLabel] = useState<HoverLabel | null>(null);

  const match = matchPath('/work/:projectId/*', location.pathname);
  const activeProjectId = match?.params.projectId ?? null;

  const showSearch = !isCollapsed && projects.length > SEARCH_THRESHOLD;
  const visibleProjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!showSearch || !q) return projects;
    return projects.filter(
      (p) => p.name.toLowerCase().includes(q) || p.key_prefix.toLowerCase().includes(q),
    );
  }, [projects, query, showSearch]);

  const itemClass = ({ isActive }: { isActive: boolean }) =>
    cx(styles.item, isActive && styles.itemActive);

  // Collapsed sidebar: names appear beside the icon on hover or keyboard focus
  const showLabel = (text: string) => (e: MouseEvent<HTMLElement> | FocusEvent<HTMLElement>) => {
    if (!isCollapsed) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setHoverLabel({ text, top: rect.top + rect.height / 2, left: rect.right + 8 });
  };
  const hideLabel = () => setHoverLabel(null);
  const hoverProps = (text: string) => ({
    onMouseEnter: showLabel(text),
    onFocus: showLabel(text),
    onMouseLeave: hideLabel,
    onBlur: hideLabel,
    'aria-label': isCollapsed ? text : undefined,
  });

  return (
    <div className={cx(styles.nav, isCollapsed && styles.collapsed)}>
      <section className={styles.section} aria-label="Menu">
        <NavLink to="/work" end className={itemClass} {...hoverProps('Home')}>
          <Home size={18} aria-hidden />
          {!isCollapsed && <span className={styles.label}>Home</span>}
        </NavLink>
      </section>

      <section className={styles.section} aria-label="Projects">
        {!isCollapsed && (
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>Projects</h2>
            {canCreate && (
              <button
                type="button"
                className={styles.addButton}
                onClick={() => setIsCreateOpen(true)}
                aria-label="New project"
                title="New project"
              >
                <Plus size={16} aria-hidden />
              </button>
            )}
          </div>
        )}

        {showSearch && (
          <label className={styles.search}>
            <Search size={14} aria-hidden />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Find a project"
              aria-label="Find a project"
            />
          </label>
        )}

        {isLoading && !isCollapsed && <p className={styles.hint}>Loading projects…</p>}
        {!isLoading && projects.length === 0 && !isCollapsed && (
          <p className={styles.hint}>No projects yet.</p>
        )}
        {showSearch && visibleProjects.length === 0 && (
          <p className={styles.hint}>No project matches.</p>
        )}

        {visibleProjects.map((project) => {
          const isOpen = project.id === activeProjectId;
          return (
            <NavLink
              key={project.id}
              to={`/work/${project.id}/board`}
              className={() => cx(styles.item, isOpen && styles.itemActive)}
              aria-current={isOpen ? 'page' : undefined}
              {...hoverProps(project.name)}
            >
              <span
                className={styles.projectTile}
                style={{ backgroundColor: project.color }}
                aria-hidden
              >
                {project.key_prefix.slice(0, 1)}
              </span>
              {!isCollapsed && <span className={styles.label}>{project.name}</span>}
            </NavLink>
          );
        })}
      </section>

      {isCollapsed &&
        hoverLabel &&
        createPortal(
          <div
            className={styles.hoverLabel}
            style={{ top: hoverLabel.top, left: hoverLabel.left }}
            aria-hidden
          >
            {hoverLabel.text}
          </div>,
          document.body,
        )}

      <CreateProjectModal isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)} />
    </div>
  );
};
