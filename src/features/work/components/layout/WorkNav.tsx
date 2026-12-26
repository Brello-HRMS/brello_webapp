import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, matchPath, useLocation } from 'react-router-dom';
import { ChevronDown, Home, Plus, Search } from 'lucide-react';

import { useOnClickOutside } from '../../../../hooks/useOnClickOutside';
import { useWorkPermissions } from '../../hooks/useWorkPermissions';
import { useWorkProjects } from '../../hooks/useWorkProjects';
import { cx } from '../../utils/cx';
import { pickBarProjects, readRecentProjects, rememberProject } from '../../utils/recentProjects';
import { CreateProjectModal } from '../home/CreateProjectModal';

import styles from './WorkNav.module.scss';

import type { WorkProjectSummary } from '../../types/workTypes';

/** Project pills in the bar; the rest are one click away in "Projects" */
const BAR_PROJECTS = 4;
/** Show a search once the list gets long */
const SEARCH_THRESHOLD = 8;

const Tile = ({ project }: { project: WorkProjectSummary }) => (
  <span className={styles.tile} style={{ backgroundColor: project.color }} aria-hidden>
    {project.key_prefix.slice(0, 1)}
  </span>
);

/** The WORK app's menu bar: Home, recent projects, and a list of every project. */
export const WorkNav = () => {
  const { pathname } = useLocation();
  const { data: projects = [], isLoading } = useWorkProjects();
  const { canCreate } = useWorkPermissions();
  const [isOpen, setIsOpen] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const activeId = matchPath('/work/:projectId/*', pathname)?.params.projectId ?? null;
  const barProjects = useMemo(
    () => pickBarProjects(projects, readRecentProjects(), activeId, BAR_PROJECTS),
    [projects, activeId],
  );
  const isKnown = projects.some((p) => p.id === activeId);

  useEffect(() => {
    if (activeId && isKnown) rememberProject(activeId);
  }, [activeId, isKnown]);

  const close = useCallback(() => {
    setIsOpen(false);
    setQuery('');
  }, []);
  useOnClickOutside(wrapRef, close);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      close();
      triggerRef.current?.focus();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isOpen, close]);

  const q = query.trim().toLowerCase();
  const matches = q
    ? projects.filter(
        (p) => p.name.toLowerCase().includes(q) || p.key_prefix.toLowerCase().includes(q),
      )
    : projects;

  return (
    <nav className={styles.nav} aria-label="Work">
      <div className={styles.pills}>
        <Link
          to="/work"
          className={cx(styles.pill, pathname === '/work' && styles.active)}
          aria-current={pathname === '/work' ? 'page' : undefined}
        >
          <Home size={16} aria-hidden />
          Home
        </Link>

        {barProjects.map((project) => {
          const isActive = project.id === activeId;
          return (
            <Link
              key={project.id}
              to={`/work/${project.id}`}
              className={cx(styles.pill, styles.project, isActive && styles.active)}
              aria-current={isActive ? 'page' : undefined}
              title={project.name}
            >
              <Tile project={project} />
              <span className={styles.name}>{project.name}</span>
            </Link>
          );
        })}

        <div className={styles.menuWrap} ref={wrapRef}>
          <button
            type="button"
            ref={triggerRef}
            className={styles.pill}
            aria-expanded={isOpen}
            onClick={() => (isOpen ? close() : setIsOpen(true))}
          >
            All projects
            <ChevronDown size={14} aria-hidden />
          </button>

          {isOpen && (
            <div className={styles.panel}>
              {projects.length > SEARCH_THRESHOLD && (
                <label className={styles.search}>
                  <Search size={14} aria-hidden />
                  <input
                    autoFocus
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Find a project"
                    aria-label="Find a project"
                  />
                </label>
              )}
              <div className={styles.list}>
                {isLoading && <p className={styles.hint}>Loading projects…</p>}
                {!isLoading && matches.length === 0 && (
                  <p className={styles.hint}>{q ? 'No project matches.' : 'No projects yet.'}</p>
                )}
                {matches.map((project) => (
                  <Link
                    key={project.id}
                    to={`/work/${project.id}`}
                    className={cx(styles.row, project.id === activeId && styles.rowActive)}
                    onClick={close}
                  >
                    <Tile project={project} />
                    <span className={styles.name}>{project.name}</span>
                    <span className={styles.key}>{project.key_prefix}</span>
                  </Link>
                ))}
              </div>
              {canCreate && (
                <button
                  type="button"
                  className={cx(styles.row, styles.create)}
                  onClick={() => {
                    close();
                    setIsCreateOpen(true);
                  }}
                >
                  <Plus size={16} aria-hidden />
                  New project
                </button>
              )}
            </div>
          )}
        </div>
      </div>
      <CreateProjectModal isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)} />
    </nav>
  );
};
