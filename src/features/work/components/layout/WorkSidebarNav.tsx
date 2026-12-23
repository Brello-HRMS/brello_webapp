import { useState } from 'react';
import { matchPath, NavLink, useLocation } from 'react-router-dom';
import { CheckSquare, Home, Inbox, Plus, Settings } from 'lucide-react';

import { useWorkProjects } from '../../hooks/useWorkProjects';
import { useWorkBoard } from '../../hooks/useWorkBoard';
import { useWorkPermissions } from '../../hooks/useWorkPermissions';
import { cx } from '../../utils/cx';
import { CreateProjectModal } from '../home/CreateProjectModal';

import styles from './WorkSidebarNav.module.scss';

interface WorkSidebarNavProps {
  isCollapsed: boolean;
}

/** Inbox count for the open project; reads the board the project page already loads. */
const InboxCount = ({ projectId }: { projectId: string }) => {
  const { topLevelTasks } = useWorkBoard(projectId);
  const count = topLevelTasks.filter((t) => t.is_triage).length;
  return count > 0 ? <span className={styles.count}>{count}</span> : null;
};

/**
 * Left navigation for the WORK app: personal views, then every project. The
 * open project expands to show its Inbox (intake) and settings.
 */
export const WorkSidebarNav = ({ isCollapsed }: WorkSidebarNavProps) => {
  const location = useLocation();
  const { data: projects = [], isLoading } = useWorkProjects();
  const { canCreate } = useWorkPermissions();
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const match = matchPath('/work/:projectId/*', location.pathname);
  const activeProjectId =
    match?.params.projectId && match.params.projectId !== 'my-tasks'
      ? match.params.projectId
      : null;

  const itemClass = ({ isActive }: { isActive: boolean }) =>
    cx(styles.item, isActive && styles.itemActive);

  return (
    <div className={cx(styles.nav, isCollapsed && styles.collapsed)}>
      <section className={styles.section} aria-label="Menu">
        {!isCollapsed && <h2 className={styles.sectionTitle}>Menu</h2>}
        <NavLink to="/work" end className={itemClass} title="Home">
          <Home size={18} aria-hidden />
          {!isCollapsed && <span className={styles.label}>Home</span>}
        </NavLink>
        <NavLink to="/work/my-tasks" className={itemClass} title="My tasks">
          <CheckSquare size={18} aria-hidden />
          {!isCollapsed && <span className={styles.label}>My tasks</span>}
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

        {isLoading && !isCollapsed && <p className={styles.hint}>Loading projects…</p>}
        {!isLoading && projects.length === 0 && !isCollapsed && (
          <p className={styles.hint}>No projects yet.</p>
        )}

        {projects.map((project) => {
          const isOpen = project.id === activeProjectId;
          return (
            <div key={project.id} className={styles.project}>
              <NavLink
                to={`/work/${project.id}/board`}
                className={() => cx(styles.item, isOpen && styles.itemActive)}
                title={project.name}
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

              {isOpen && !isCollapsed && (
                <div className={styles.subItems}>
                  <NavLink to={`/work/${project.id}/triage`} className={itemClass}>
                    <Inbox size={16} aria-hidden />
                    <span className={styles.label}>Inbox</span>
                    <InboxCount projectId={project.id} />
                  </NavLink>
                  <NavLink to={`/work/${project.id}/settings`} className={itemClass}>
                    <Settings size={16} aria-hidden />
                    <span className={styles.label}>Settings</span>
                  </NavLink>
                </div>
              )}
            </div>
          );
        })}
      </section>

      <CreateProjectModal isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)} />
    </div>
  );
};
