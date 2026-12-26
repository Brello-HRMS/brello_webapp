import { useMemo, useState } from 'react';
import { matchPath, NavLink, useLocation } from 'react-router-dom';
import { Home, Plus, Search } from 'lucide-react';

import { useWorkProjects } from '../../hooks/useWorkProjects';
import { useWorkPermissions } from '../../hooks/useWorkPermissions';
import { cx } from '../../utils/cx';
import { CreateProjectModal } from '../home/CreateProjectModal';

import styles from './WorkSidebarNav.module.scss';

/** Show a project search once the list gets long */
const SEARCH_THRESHOLD = 8;

/** The WORK app's menu on phones and tablets: Home, then every project. */
export const WorkSidebarNav = () => {
  const location = useLocation();
  const { data: projects = [], isLoading } = useWorkProjects();
  const { canCreate } = useWorkPermissions();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [query, setQuery] = useState('');

  const match = matchPath('/work/:projectId/*', location.pathname);
  const activeProjectId = match?.params.projectId ?? null;

  const showSearch = projects.length > SEARCH_THRESHOLD;
  const visibleProjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!showSearch || !q) return projects;
    return projects.filter(
      (p) => p.name.toLowerCase().includes(q) || p.key_prefix.toLowerCase().includes(q),
    );
  }, [projects, query, showSearch]);

  const itemClass = ({ isActive }: { isActive: boolean }) =>
    cx(styles.item, isActive && styles.itemActive);

  return (
    <div className={styles.nav}>
      <section className={styles.section} aria-label="Menu">
        <NavLink to="/work" end className={itemClass}>
          <Home size={18} aria-hidden />
          <span className={styles.label}>Home</span>
        </NavLink>
      </section>

      <section className={styles.section} aria-label="Projects">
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

        {isLoading && <p className={styles.hint}>Loading projects…</p>}
        {!isLoading && projects.length === 0 && <p className={styles.hint}>No projects yet.</p>}
        {showSearch && visibleProjects.length === 0 && (
          <p className={styles.hint}>No project matches.</p>
        )}

        {visibleProjects.map((project) => {
          const isOpen = project.id === activeProjectId;
          return (
            <NavLink
              key={project.id}
              to={`/work/${project.id}`}
              className={() => cx(styles.item, isOpen && styles.itemActive)}
              aria-current={isOpen ? 'page' : undefined}
            >
              <span
                className={styles.projectTile}
                style={{ backgroundColor: project.color }}
                aria-hidden
              >
                {project.key_prefix.slice(0, 1)}
              </span>
              <span className={styles.label}>{project.name}</span>
            </NavLink>
          );
        })}
      </section>

      <CreateProjectModal isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)} />
    </div>
  );
};
