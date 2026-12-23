import { useMemo } from 'react';

import { buildOpenBlockers } from '../utils/blockers';

import { useWorkBoard } from './useWorkBoard';
import { useWorkLinks } from './useWorkTaskDetail';

import type { WorkTask } from '../types/workTypes';

const NO_BLOCKERS = new Map<string, WorkTask[]>();

/** Open blockers for every task in the project, keyed by the blocked task's id. */
export const useWorkBlockers = (projectId: string | undefined): Map<string, WorkTask[]> => {
  const { data: links } = useWorkLinks(projectId);
  const { taskById, doneStatusIds } = useWorkBoard(projectId);
  return useMemo(
    () => (links?.length ? buildOpenBlockers(links, taskById, doneStatusIds) : NO_BLOCKERS),
    [links, taskById, doneStatusIds],
  );
};
