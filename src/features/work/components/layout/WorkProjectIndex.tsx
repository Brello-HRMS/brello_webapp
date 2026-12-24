import { Navigate, useLocation } from 'react-router-dom';

import { useWorkBoard } from '../../hooks/useWorkBoard';
import { useWorkPreferences } from '../../hooks/useWorkCustomization';
import { landingTab } from '../../utils/workSchema';
import { WorkSkeleton } from '../shared/WorkStates';

import { useWorkProjectContext } from './workOutletContext';

/** Opening a project lands on the person's default tab, else the project's. */
export const WorkProjectIndex = () => {
  const { projectId } = useWorkProjectContext();
  const { search } = useLocation();
  const { board, sprintsEnabled } = useWorkBoard(projectId);
  const { prefs, isLoaded } = useWorkPreferences(projectId);
  if (!board || !isLoaded) return <WorkSkeleton variant="board" />;
  const tab = landingTab(board.project.tab_settings, prefs?.default_tab, sprintsEnabled);
  // Keep ?task=… so a link to the project can open a task
  return <Navigate to={{ pathname: tab, search }} replace />;
};

export default WorkProjectIndex;
