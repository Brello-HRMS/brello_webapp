import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FolderKanban, Plus, Search, Sparkles } from 'lucide-react';

import { Button } from '../../components/ui/Button/Button';
import { useMyFocus, useWorkProjects } from '../../features/work/hooks/useWorkProjects';
import { useWorkPermissions } from '../../features/work/hooks/useWorkPermissions';
import { useCreateSampleProject } from '../../features/work/hooks/useSampleProject';
import { CreateProjectModal } from '../../features/work/components/home/CreateProjectModal';
import { MyWorkList } from '../../features/work/components/home/MyWorkList';
import {
  WorkEmptyState,
  WorkErrorState,
  WorkSkeleton,
} from '../../features/work/components/shared/WorkStates';
import { ProgressStrip } from '../../features/work/components/shared/ProgressStrip';
import { isOpenFocusTask } from '../../features/work/utils/myFocus';
import { HEALTH_META } from '../../features/work/utils/workMeta';
import { formatRelative } from '../../features/work/utils/workFormat';
import styles from '../../features/work/components/home/WorkHome.module.scss';

import type { WorkProjectSummary } from '../../features/work/types/workTypes';

const ProjectCard = ({ project }: { project: WorkProjectSummary }) => {
  const health = HEALTH_META[project.health_status] ?? HEALTH_META.ON_TRACK;
  const done = project.done_count ?? 0;
  const overdue = project.overdue_count ?? 0;

  return (
    <Link to={`/work/${project.id}`} className={styles.projectCard}>
      <span className={styles.projectTop}>
        <span className={styles.projectTile} style={{ backgroundColor: project.color }} aria-hidden>
          {project.key_prefix.slice(0, 1)}
        </span>
        <span className={styles.projectMain}>
          <span className={styles.projectName}>{project.name}</span>
          <span className={styles.projectMeta}>
            {project.description?.trim() || project.key_prefix}
          </span>
        </span>
        <span
          className={styles.healthPill}
          style={{ color: health.color, backgroundColor: health.bg }}
        >
          {health.label}
        </span>
      </span>

      <ProgressStrip variant="slim" counts={{ DONE: done, TODO: project.task_count - done }} />

      <span className={styles.projectFoot}>
        <span>{project.task_count ? `${done} of ${project.task_count} done` : 'No tasks yet'}</span>
        {overdue > 0 && <span className={styles.overdueText}>{overdue} overdue</span>}
        <span className={styles.projectUpdated}>
          {project.updated_at ? `Updated ${formatRelative(project.updated_at)}` : ''}
        </span>
      </span>
    </Link>
  );
};

export const WorkHomePage = () => {
  const { data: projects = [], isLoading, isError, refetch } = useWorkProjects();
  const { canCreate } = useWorkPermissions();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [query, setQuery] = useState('');
  const { data: focus = [] } = useMyFocus();
  const navigate = useNavigate();
  const createSample = useCreateSampleProject();

  const visibleProjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) => p.name.toLowerCase().includes(q) || p.key_prefix.toLowerCase().includes(q),
    );
  }, [projects, query]);

  const openItems = projects.reduce((n, p) => n + p.task_count - (p.done_count ?? 0), 0);
  const doneItems = projects.reduce((n, p) => n + (p.done_count ?? 0), 0);
  const overdue = projects.reduce((n, p) => n + (p.overdue_count ?? 0), 0);
  const hasProjects = !isLoading && !isError && projects.length > 0;

  const figures = [
    { label: 'Assigned to me', value: focus.filter(isOpenFocusTask).length },
    { label: 'Open tasks', value: openItems },
    { label: 'Overdue', value: overdue, isAlert: overdue > 0 },
    { label: 'Done', value: doneItems },
  ];

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headline}>
          <h1 className={styles.title}>Work</h1>
          {!hasProjects && (
            <p className={styles.subtitle}>Plan, track and ship work across your teams.</p>
          )}
        </div>
        {hasProjects && (
          <dl className={styles.figures}>
            {figures.map(({ label, value, isAlert }) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd className={isAlert ? styles.overdueText : undefined}>{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {canCreate && (
          <Button onClick={() => setIsCreateOpen(true)}>
            <Plus size={16} aria-hidden className={styles.buttonIcon} />
            New project
          </Button>
        )}
      </header>

      <div className={hasProjects ? styles.columns : undefined}>
        {hasProjects && (
          <section className={styles.myWorkSection} aria-labelledby="work-mine-heading">
            <div className={styles.sectionHeader}>
              <h2 id="work-mine-heading">My work</h2>
            </div>
            <MyWorkList projects={projects} />
          </section>
        )}

        <section className={styles.projectsSection} aria-labelledby="work-projects-heading">
          <div className={styles.sectionHeader}>
            <h2 id="work-projects-heading">
              Projects
              {hasProjects && <span className={styles.sectionCount}>{projects.length}</span>}
            </h2>
            {projects.length > 5 && (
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
              description="A project holds a board, a list and docs for one stream of work. Not sure where to start? Try a sample project with a few tasks."
              action={
                canCreate ? (
                  <div className={styles.emptyActions}>
                    <Button onClick={() => setIsCreateOpen(true)}>Create project</Button>
                    <Button
                      variant="outline"
                      isLoading={createSample.isPending}
                      onClick={() =>
                        createSample.mutate(undefined, {
                          onSuccess: (project) => navigate(`/work/${project.id}`),
                        })
                      }
                    >
                      <Sparkles size={16} aria-hidden className={styles.buttonIcon} />
                      Create a sample project
                    </Button>
                  </div>
                ) : undefined
              }
            />
          )}

          {visibleProjects.length > 0 && (
            <ul className={styles.projectList}>
              {visibleProjects.map((project) => (
                <li key={project.id}>
                  <ProjectCard project={project} />
                </li>
              ))}
            </ul>
          )}
          {hasProjects && visibleProjects.length === 0 && (
            <p className={styles.noMatch}>No project matches “{query}”.</p>
          )}
        </section>
      </div>

      <CreateProjectModal isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)} />
    </div>
  );
};

export default WorkHomePage;
