import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FolderKanban, Plus, Search } from 'lucide-react';

import { Button } from '../../components/ui/Button/Button';
import { useWorkProjects } from '../../features/work/hooks/useWorkProjects';
import { useWorkPermissions } from '../../features/work/hooks/useWorkPermissions';
import { CreateProjectModal } from '../../features/work/components/home/CreateProjectModal';
import { MyWorkList } from '../../features/work/components/home/MyWorkList';
import {
  WorkEmptyState,
  WorkErrorState,
  WorkSkeleton,
} from '../../features/work/components/shared/WorkStates';
import { HEALTH_META } from '../../features/work/utils/workMeta';
import styles from '../../features/work/components/home/WorkHome.module.scss';

export const WorkHomePage = () => {
  const { data: projects = [], isLoading, isError, refetch } = useWorkProjects();
  const { canCreate } = useWorkPermissions();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [query, setQuery] = useState('');

  const visibleProjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) => p.name.toLowerCase().includes(q) || p.key_prefix.toLowerCase().includes(q),
    );
  }, [projects, query]);

  const atRisk = projects.filter((p) => p.health_status !== 'ON_TRACK').length;
  const totalItems = projects.reduce((n, p) => n + p.task_count, 0);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Work</h1>
          <p className={styles.subtitle}>Plan, track and ship work across your teams.</p>
        </div>
        {canCreate && (
          <Button onClick={() => setIsCreateOpen(true)}>
            <Plus size={16} aria-hidden className={styles.buttonIcon} />
            New project
          </Button>
        )}
      </header>

      {!isLoading && !isError && projects.length > 0 && (
        <div className={styles.statRow}>
          <div>
            <strong>{projects.length}</strong>
            <span>Projects</span>
          </div>
          <div>
            <strong>{totalItems}</strong>
            <span>Work items</span>
          </div>
          <div>
            <strong className={atRisk ? styles.riskValue : undefined}>{atRisk}</strong>
            <span>Need attention</span>
          </div>
        </div>
      )}

      <div className={styles.columns}>
        <section className={styles.projectsSection} aria-labelledby="work-projects-heading">
          <div className={styles.sectionHeader}>
            <h2 id="work-projects-heading">Projects</h2>
            {projects.length > 6 && (
              <label className={styles.projectSearch}>
                <Search size={14} aria-hidden />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Find a project"
                  aria-label="Find a project"
                />
              </label>
            )}
          </div>

          {isLoading && <WorkSkeleton rows={4} />}
          {isError && <WorkErrorState onRetry={() => void refetch()} />}
          {!isLoading && !isError && projects.length === 0 && (
            <WorkEmptyState
              icon={<FolderKanban size={32} />}
              title="Start your first project"
              description="A project holds a board, backlog, sprints and docs for one stream of work."
              action={
                canCreate ? (
                  <Button onClick={() => setIsCreateOpen(true)}>Create project</Button>
                ) : undefined
              }
            />
          )}

          <div className={styles.projectGrid}>
            {visibleProjects.map((project) => {
              const health = HEALTH_META[project.health_status] ?? HEALTH_META.ON_TRACK;
              return (
                <Link
                  key={project.id}
                  to={`/work/${project.id}/board`}
                  className={styles.projectCard}
                >
                  <div className={styles.projectCardTop}>
                    <span className={styles.projectTile} style={{ backgroundColor: project.color }}>
                      {project.key_prefix.slice(0, 2)}
                    </span>
                    <span
                      className={styles.healthPill}
                      style={{ color: health.color, backgroundColor: health.bg }}
                    >
                      {health.label}
                    </span>
                  </div>
                  <h3 className={styles.projectName}>{project.name}</h3>
                  <p className={styles.projectMeta}>
                    {project.key_prefix} · {project.task_count}{' '}
                    {project.task_count === 1 ? 'item' : 'items'}
                  </p>
                </Link>
              );
            })}
          </div>
        </section>

        <section className={styles.myWorkSection} aria-labelledby="work-mine-heading">
          <div className={styles.sectionHeader}>
            <h2 id="work-mine-heading">Assigned to me</h2>
          </div>
          <MyWorkList projects={projects} />
        </section>
      </div>

      <CreateProjectModal isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)} />
    </div>
  );
};

export default WorkHomePage;
