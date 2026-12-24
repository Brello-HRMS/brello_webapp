import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate } from 'react-router-dom';

import { RequireAccess } from '../components/common';
import { ModuleCode } from '../enum/modules';
import { WorkSkeleton } from '../features/work/components/shared/WorkStates';

import type { RouteObject } from 'react-router-dom';

const WorkHomePage = lazy(() => import('../pages/work/WorkHomePage'));
const WorkProjectLayout = lazy(() => import('../pages/work/WorkProjectLayout'));
const BoardView = lazy(() => import('../features/work/components/board/BoardView'));
const ListView = lazy(() => import('../features/work/components/list/ListView'));
const BacklogView = lazy(() => import('../features/work/components/backlog/BacklogView'));
const TimelineView = lazy(() => import('../features/work/components/timeline/TimelineView'));
const WorkloadView = lazy(() => import('../features/work/components/workload/WorkloadView'));
const TriageView = lazy(() => import('../features/work/components/triage/TriageView'));
const DocsView = lazy(() => import('../features/work/components/docs/DocsView'));
const ReportsView = lazy(() => import('../features/work/components/reports/ReportsView'));
const WorkProjectIndex = lazy(() => import('../features/work/components/layout/WorkProjectIndex'));
const SettingsView = lazy(() => import('../features/work/components/settings/SettingsView'));
const WorkTaskByKey = lazy(() => import('../features/work/components/layout/WorkTaskByKey'));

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
  // "My tasks" is the top of the WORK home page now
  { path: 'work/my-tasks', element: <Navigate to="/work" replace /> },
  // Short link by task key: /work/browse/WEB-12
  { path: 'work/browse/:taskKey', element: guard(view(<WorkTaskByKey />, 'board')) },
  {
    path: 'work/:projectId',
    element: guard(<WorkProjectLayout />),
    children: [
      { index: true, element: view(<WorkProjectIndex />, 'board') },
      { path: 'reports', element: view(<ReportsView />) },
      // Overview and Insights were merged into Reports; keep old links working
      { path: 'overview', element: <Navigate to="../reports" replace /> },
      { path: 'insights', element: <Navigate to="../reports?section=insights" replace /> },
      { path: 'board', element: view(<BoardView />, 'board') },
      { path: 'list', element: view(<ListView />) },
      { path: 'backlog', element: view(<BacklogView />) },
      { path: 'timeline', element: view(<TimelineView />) },
      { path: 'workload', element: view(<WorkloadView />) },
      { path: 'triage', element: view(<TriageView />) },
      { path: 'docs', element: view(<DocsView />) },
      { path: 'settings', element: view(<SettingsView />) },
      { path: '*', element: <Navigate to=".." replace /> },
    ],
  },
];
