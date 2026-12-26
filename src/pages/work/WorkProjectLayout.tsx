import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Link,
  Navigate,
  NavLink,
  Outlet,
  useLocation,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import {
  BarChart3,
  CalendarRange,
  ChevronLeft,
  FileText,
  Inbox,
  Kanban,
  ListTodo,
  Plus,
  Rows3,
  Settings,
  Users,
} from 'lucide-react';

import { Button } from '../../components/ui/Button/Button';
import { useWorkBoard } from '../../features/work/hooks/useWorkBoard';
import { useWorkPermissions } from '../../features/work/hooks/useWorkPermissions';
import { WorkSchemaProvider } from '../../features/work/components/shared/WorkSchemaProvider';
import { visibleTabs } from '../../features/work/utils/workSchema';
import { WorkFilterBar } from '../../features/work/components/layout/WorkFilterBar';
import { CreateTaskModal } from '../../features/work/components/create/CreateTaskModal';
import { TaskDrawer } from '../../features/work/components/task/TaskDrawer';
import {
  ProgressStrip,
  type ProgressCounts,
} from '../../features/work/components/shared/ProgressStrip';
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
import { getDueState } from '../../features/work/utils/workFormat';
import { HEALTH_META } from '../../features/work/utils/workMeta';
import { cx } from '../../features/work/utils/cx';
import styles from '../../features/work/components/layout/WorkLayout.module.scss';

interface ViewTab {
  id: WorkViewId;
  label: string;
  icon: typeof Kanban;
  /** Sprints mode only */
  sprintsOnly?: boolean;
}

const VIEW_TABS: ViewTab[] = [
  { id: 'board', label: 'Board', icon: Kanban },
  { id: 'list', label: 'List', icon: Rows3 },
  { id: 'backlog', label: 'Backlog', icon: ListTodo, sprintsOnly: true },
  { id: 'timeline', label: 'Timeline', icon: CalendarRange },
  { id: 'workload', label: 'Workload', icon: Users },
  { id: 'docs', label: 'Docs', icon: FileText },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
];

/** Where "Back" on the settings page returns to; set by the gear link */
interface SettingsLinkState {
  from?: string;
}

export const WorkProjectLayout = () => {
  const { projectId = '' } = useParams<{ projectId: string }>();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { board, topLevelTasks, statusById, sprintsEnabled, isLoading, isError, refetch, error } =
    useWorkBoard(projectId);
  const { canCreate, canEdit } = useWorkPermissions();

  const [createState, setCreateState] = useState<{ open: boolean; defaults?: CreateTaskDefaults }>({
    open: false,
  });

  const activeView = (location.pathname.split('/')[3] ?? 'board') as WorkViewId;
  const showFilters = FILTERABLE_VIEWS.includes(activeView);
  const filters = useMemo(() => filtersFromParams(searchParams), [searchParams]);
  const openTaskId = searchParams.get('task');

  /** Where a view can render its own controls at the end of the filter bar */
  const [toolbarSlot, setToolbarSlot] = useState<HTMLDivElement | null>(null);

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
    () => ({ projectId, filters, openTask, openCreate, toolbarSlot }),
    [projectId, filters, openTask, openCreate, toolbarSlot],
  );

  const { counts, itemCount, overdueCount } = useMemo(() => {
    const items = topLevelTasks.filter((t) => !t.is_triage);
    const byCategory: ProgressCounts = {};
    let overdue = 0;
    items.forEach((t) => {
      const category = statusById.get(t.status_id)?.category ?? 'TODO';
      byCategory[category] = (byCategory[category] ?? 0) + 1;
      if (getDueState(t.due_date, category === 'DONE') === 'overdue') overdue += 1;
    });
    return { counts: byCategory, itemCount: items.length, overdueCount: overdue };
  }, [topLevelTasks, statusById]);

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

  // Simple projects have no backlog; old links land on the board
  if (activeView === 'backlog' && !sprintsEnabled) {
    return <Navigate to={`/work/${projectId}`} replace />;
  }

  const { project } = board;
  const health = HEALTH_META[project.health_status] ?? HEALTH_META.ON_TRACK;
  const inboxCount = topLevelTasks.length - itemCount;
  const isSettings = activeView === 'settings';
  const backTo = (location.state as SettingsLinkState | null)?.from ?? `/work/${projectId}`;

  // The project's own order; a hidden tab still shows while you are on it
  const shownIds: string[] = visibleTabs(project.tab_settings, sprintsEnabled);
  const tabPosition = (id: string) => {
    const i = shownIds.indexOf(id);
    return i === -1 ? shownIds.length : i;
  };
  const tabs: ViewTab[] = [
    ...VIEW_TABS.filter(
      (t) => (shownIds.includes(t.id) || t.id === activeView) && (!t.sprintsOnly || sprintsEnabled),
    ).sort((a, b) => tabPosition(a.id) - tabPosition(b.id)),
    // The inbox only earns a tab while something is waiting in it
    ...(inboxCount > 0 || activeView === 'triage'
      ? [{ id: 'triage' as const, label: 'Inbox', icon: Inbox }]
      : []),
  ];

  return (
    <WorkSchemaProvider project={project}>
      <div className={styles.page}>
        <header className={styles.projectHeader}>
          <div className={styles.projectIdentity}>
            <div className={styles.projectNameRow}>
              <span
                className={styles.projectTile}
                style={{ backgroundColor: project.color }}
                aria-hidden
              >
                {project.key_prefix.slice(0, 1)}
              </span>
              <h1 className={styles.projectName}>{project.name}</h1>
              <span
                className={styles.healthPill}
                style={{ color: health.color, backgroundColor: health.bg }}
              >
                {health.label}
              </span>
              {overdueCount > 0 && (
                <span className={styles.overduePill}>{overdueCount} overdue</span>
              )}
            </div>
            <p className={styles.projectDescription}>
              {project.description ||
                `${project.key_prefix} · ${itemCount} ${itemCount === 1 ? 'task' : 'tasks'}`}
            </p>
          </div>

          {/* Reports opens with the same strip, full width */}
          {!isSettings && activeView !== 'reports' && (
            <ProgressStrip counts={counts} className={styles.headerProgress} />
          )}

          <div className={styles.projectActions}>
            {canEdit && !isSettings && (
              <Link
                to={`/work/${projectId}/settings`}
                state={{ from: `${location.pathname}${location.search}` } as SettingsLinkState}
                className={styles.iconButton}
                aria-label="Project settings"
                title="Project settings"
              >
                <Settings size={18} aria-hidden />
              </Link>
            )}
            {canCreate && (
              <Button onClick={() => openCreate()} title="Create task (C)">
                <Plus size={16} aria-hidden />
                Create
                <kbd className={styles.shortcut} aria-hidden>
                  C
                </kbd>
              </Button>
            )}
          </div>
        </header>

        {isSettings ? (
          <div className={styles.offTabBar}>
            <Link to={backTo} className={styles.backLink}>
              <ChevronLeft size={16} aria-hidden />
              Back
            </Link>
            <h2 className={styles.offTabTitle}>Project settings</h2>
          </div>
        ) : (
          <div className={styles.toolbar}>
            <nav className={styles.tabs} aria-label="Project views">
              {tabs.map(({ id, label, icon: Icon }) => (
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
                  {id === 'triage' && inboxCount > 0 && (
                    <span className={styles.tabCount}>{inboxCount}</span>
                  )}
                </NavLink>
              ))}
            </nav>
            {showFilters && (
              <WorkFilterBar
                projectId={projectId}
                filters={filters}
                onChange={setFilters}
                endSlotRef={setToolbarSlot}
              />
            )}
          </div>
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
    </WorkSchemaProvider>
  );
};

export default WorkProjectLayout;
