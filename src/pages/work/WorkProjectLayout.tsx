import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useParams, useSearchParams } from 'react-router-dom';
import {
  BarChart3,
  CalendarRange,
  ChevronLeft,
  FileText,
  Kanban,
  LayoutDashboard,
  ListTodo,
  Plus,
  Rows3,
  Settings,
} from 'lucide-react';

import { Button } from '../../components/ui/Button/Button';
import { useWorkBoard } from '../../features/work/hooks/useWorkBoard';
import { useWorkPermissions } from '../../features/work/hooks/useWorkPermissions';
import { WorkFilterBar } from '../../features/work/components/layout/WorkFilterBar';
import { CreateTaskModal } from '../../features/work/components/create/CreateTaskModal';
import { TaskDrawer } from '../../features/work/components/task/TaskDrawer';
import { MemberAvatar } from '../../features/work/components/shared/WorkBadges';
import {
  WorkErrorState,
  WorkSkeleton,
  WorkEmptyState,
} from '../../features/work/components/shared/WorkStates';
import {
  FILTERABLE_VIEWS,
  type CreateTaskDefaults,
  type WorkProjectOutletContext,
  type WorkViewId,
} from '../../features/work/components/layout/workOutletContext';
import {
  applyFiltersToParams,
  filtersFromParams,
  type WorkTaskFilters,
} from '../../features/work/utils/taskFilters';
import { HEALTH_META } from '../../features/work/utils/workMeta';
import { cx } from '../../features/work/utils/cx';
import styles from '../../features/work/components/layout/WorkLayout.module.scss';
import { useBreadcrumbLabel } from '../../hooks/useBreadcrumbLabel';

const VIEW_TABS: Array<{ id: WorkViewId; label: string; icon: typeof Kanban }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'board', label: 'Board', icon: Kanban },
  { id: 'list', label: 'List', icon: Rows3 },
  { id: 'backlog', label: 'Backlog', icon: ListTodo },
  { id: 'timeline', label: 'Timeline', icon: CalendarRange },
  { id: 'docs', label: 'Docs', icon: FileText },
  { id: 'insights', label: 'Insights', icon: BarChart3 },
];

/** Views reached from the sidebar (Inbox) or the header gear, not a tab */
const OFF_TAB_TITLES: Partial<Record<WorkViewId, string>> = {
  triage: 'Inbox',
  settings: 'Project settings',
};

/** Max avatars in the header's "people on this project" stack */
const HEADER_AVATARS = 5;

export const WorkProjectLayout = () => {
  const { projectId = '' } = useParams<{ projectId: string }>();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { board, topLevelTasks, memberById, isLoading, isError, refetch, error } =
    useWorkBoard(projectId);
  const { canCreate } = useWorkPermissions();
  useBreadcrumbLabel(projectId, board?.project.name);

  const [createState, setCreateState] = useState<{ open: boolean; defaults?: CreateTaskDefaults }>({
    open: false,
  });

  const activeView = (location.pathname.split('/')[3] ?? 'board') as WorkViewId;
  const showFilters = FILTERABLE_VIEWS.includes(activeView);
  const filters = useMemo(() => filtersFromParams(searchParams), [searchParams]);
  const openTaskId = searchParams.get('task');

  const contributors = useMemo(() => {
    const ids = new Set<string>();
    topLevelTasks.forEach((t) => t.assignee_id && ids.add(t.assignee_id));
    return [...ids].map((id) => memberById.get(id)).filter(Boolean);
  }, [topLevelTasks, memberById]);

  const setFilters = useCallback(
    (next: WorkTaskFilters) => {
      setSearchParams((prev) => applyFiltersToParams(prev, next), { replace: true });
    },
    [setSearchParams],
  );

  const openTask = useCallback(
    (taskId: string) => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set('task', taskId);
        return next;
      });
    },
    [setSearchParams],
  );

  const closeTask = useCallback(() => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete('task');
      return next;
    });
  }, [setSearchParams]);

  const openCreate = useCallback(
    (defaults?: CreateTaskDefaults) => setCreateState({ open: true, defaults }),
    [],
  );

  // "C" opens quick create, like Jira/Linear — ignored while typing
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key.toLowerCase() === 'c' && canCreate && !createState.open) {
        e.preventDefault();
        openCreate();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canCreate, createState.open, openCreate]);

  const outletContext: WorkProjectOutletContext = useMemo(
    () => ({ projectId, filters, openTask, openCreate }),
    [projectId, filters, openTask, openCreate],
  );

  if (isLoading) {
    return (
      <div className={styles.page}>
        <WorkSkeleton variant="board" />
      </div>
    );
  }

  if (isError || !board) {
    const notFound = (error as { status?: number } | null)?.status === 404;
    return (
      <div className={styles.page}>
        {notFound ? (
          <WorkEmptyState
            title="Project not found"
            description="It may have been deleted, or you may not have access to it."
            action={
              <Link to="/work" className={styles.textLink}>
                Back to all projects
              </Link>
            }
          />
        ) : (
          <WorkErrorState onRetry={() => void refetch()} />
        )}
      </div>
    );
  }

  const { project } = board;
  const health = HEALTH_META[project.health_status] ?? HEALTH_META.ON_TRACK;
  const itemCount = topLevelTasks.filter((t) => !t.is_triage).length;
  const offTabTitle = OFF_TAB_TITLES[activeView];

  return (
    <div className={styles.page}>
      <header className={styles.projectHeader}>
        <div className={styles.projectTitleRow}>
          <div className={styles.projectIdentity}>
            <div className={styles.projectNameRow}>
              <span
                className={styles.projectSwatch}
                style={{ backgroundColor: project.color }}
                aria-hidden
              />
              <h1 className={styles.projectName}>{project.name}</h1>
              <span
                className={styles.healthPill}
                style={{ color: health.color, backgroundColor: health.bg }}
              >
                {health.label}
              </span>
            </div>
            <p className={styles.projectDescription}>
              {project.description ||
                `${project.key_prefix} · ${itemCount} work ${itemCount === 1 ? 'item' : 'items'}`}
            </p>
          </div>

          <div className={styles.projectActions}>
            {contributors.length > 0 && (
              <div className={styles.avatarStack} aria-label="People with assigned work">
                {contributors.slice(0, HEADER_AVATARS).map((m) => (
                  <MemberAvatar key={m!.id} member={m} size="md" />
                ))}
                {contributors.length > HEADER_AVATARS && (
                  <span className={styles.avatarMore}>+{contributors.length - HEADER_AVATARS}</span>
                )}
              </div>
            )}
            <NavLink
              to={`/work/${projectId}/settings`}
              className={({ isActive }) =>
                cx(styles.iconButton, isActive && styles.iconButtonActive)
              }
              aria-label="Project settings"
              title="Project settings"
            >
              <Settings size={18} aria-hidden />
            </NavLink>
            {canCreate && (
              <Button onClick={() => openCreate()} title="Create task (C)">
                <Plus size={16} aria-hidden />
                Create
              </Button>
            )}
          </div>
        </div>

        {offTabTitle ? (
          <div className={styles.offTabBar}>
            <Link to={`/work/${projectId}/board`} className={styles.backLink}>
              <ChevronLeft size={16} aria-hidden />
              Back to board
            </Link>
            <h2 className={styles.offTabTitle}>{offTabTitle}</h2>
          </div>
        ) : (
          <nav className={styles.tabs} aria-label="Project views">
            {VIEW_TABS.map(({ id, label, icon: Icon }) => (
              <NavLink
                key={id}
                to={{
                  pathname: `/work/${projectId}/${id}`,
                  search:
                    showFilters && FILTERABLE_VIEWS.includes(id) ? searchParams.toString() : '',
                }}
                className={({ isActive }) => cx(styles.tab, isActive && styles.tabActive)}
              >
                <Icon size={16} aria-hidden />
                {label}
              </NavLink>
            ))}
          </nav>
        )}
      </header>

      {showFilters && (
        <WorkFilterBar projectId={projectId} filters={filters} onChange={setFilters} />
      )}

      <div className={styles.viewBody}>
        <Outlet context={outletContext} />
      </div>

      {openTaskId && (
        <TaskDrawer
          projectId={projectId}
          taskId={openTaskId}
          onClose={closeTask}
          onOpenTask={openTask}
        />
      )}

      <CreateTaskModal
        projectId={projectId}
        isOpen={createState.open}
        defaults={createState.defaults}
        onClose={() => setCreateState({ open: false })}
      />
    </div>
  );
};

export default WorkProjectLayout;
