import { useMemo, type ReactNode } from 'react';

import { WorkSchemaContext } from '../../hooks/useWorkSchema';
import { buildWorkSchema } from '../../utils/workSchema';

import type { WorkProject } from '../../types/workTypes';

/**
 * Makes a project's task types and priorities available to everything below
 * (icons, pickers, filters). Outside a provider the defaults apply.
 */
export const WorkSchemaProvider = ({
  project,
  children,
}: {
  project: Pick<WorkProject, 'task_types' | 'priorities'> | null | undefined;
  children: ReactNode;
}) => {
  const taskTypes = project?.task_types;
  const priorities = project?.priorities;
  const schema = useMemo(
    () => buildWorkSchema({ task_types: taskTypes, priorities }),
    [taskTypes, priorities],
  );
  return <WorkSchemaContext.Provider value={schema}>{children}</WorkSchemaContext.Provider>;
};
