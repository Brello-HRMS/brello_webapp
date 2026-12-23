import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate } from 'react-router-dom';

import { RequireAccess } from '../components/common';
import { ModuleCode } from '../enum/modules';
import { WorkSkeleton } from '../features/work/components/shared/WorkStates';

import type { RouteObject } from 'react-router-dom';

const WorkHomePage = lazy(() => import('../pages/work/WorkHomePage'));
const WorkProjectLayout = lazy(() => import('../pages/work/WorkProjectLayout'));
const OverviewView = lazy(() => import('../features/work/components/overview/OverviewView'));
const MyTasksPage = lazy(() => import('../pages/work/MyTasksPage'));
const BoardView = lazy(() => import('../features/work/components/board/BoardView'));
const ListView = lazy(() => import('../features/work/components/list/ListView'));
const BacklogView = lazy(() => import('../features/work/components/backlog/BacklogView'));
const TimelineView = lazy(() => import('../features/work/components/timeline/TimelineView'));
const TriageView = lazy(() => import('../features/work/components/triage/TriageView'));
const DocsView = lazy(() => import('../features/work/components/docs/DocsView'));
const InsightsView = lazy(() => import('../features/work/components/insights/InsightsView'));
const SettingsView = lazy(() => import('../features/work/components/settings/SettingsView'));

const guard = (element: ReactNode) => (
  <RequireAccess module={ModuleCode.WORK_BOARD}>{element}</RequireAccess>
);

/** Each view gets its own Suspense so switching tabs keeps the project header mounted */
const view = (element: ReactNode, variant: 'list' | 'board' = 'list') => (
  <Suspense fallback={<WorkSkeleton variant={variant} />}>{element}</Suspense>
);

/** WORK app (project management). Mounted once under MainLayout. */
export const workRoutes: RouteObject[] = [
  { path: 'work', element: guard(<WorkHomePage />) },
  { path: 'work/my-tasks', element: guard(<MyTasksPage />) },
  {
    path: 'work/:projectId',
    element: guard(<WorkProjectLayout />),
    children: [
      { index: true, element: <Navigate to="board" replace /> },
      { path: 'overview', element: view(<OverviewView />) },
      { path: 'board', element: view(<BoardView />, 'board') },
      { path: 'list', element: view(<ListView />) },
      { path: 'backlog', element: view(<BacklogView />) },
      { path: 'timeline', element: view(<TimelineView />) },
      { path: 'triage', element: view(<TriageView />) },
      { path: 'docs', element: view(<DocsView />) },
      { path: 'insights', element: view(<InsightsView />) },
      { path: 'settings', element: view(<SettingsView />) },
      { path: '*', element: <Navigate to="board" replace /> },
    ],
  },
];
