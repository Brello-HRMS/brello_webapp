import { useMutation, useQueryClient } from '@tanstack/react-query';
import moment from 'moment';

import { createWorkProject, createWorkTask, getWorkBoard } from '../api/workApi';
import { workKeys } from '../api/workQueryKeys';
import { toastWorkError } from '../utils/workErrors';
import { getAuthUser } from '../../../utils/authUtils';

import type { WorkStatusCategory, WorkTaskPriority, WorkProject } from '../types/workTypes';

interface SampleTask {
  title: string;
  category: WorkStatusCategory;
  priority: WorkTaskPriority;
  /** Days from today; null = no due date */
  dueInDays: number | null;
  mine?: boolean;
}

const SAMPLE_TASKS: SampleTask[] = [
  {
    title: 'Agree the launch date with the team',
    category: 'DONE',
    priority: 'HIGH',
    dueInDays: -2,
  },
  {
    title: 'Draft the announcement email',
    category: 'IN_PROGRESS',
    priority: 'MEDIUM',
    dueInDays: 1,
    mine: true,
  },
  { title: 'Update the help centre article', category: 'TODO', priority: 'LOW', dueInDays: 5 },
  {
    title: 'Book the team kick-off meeting',
    category: 'TODO',
    priority: 'MEDIUM',
    dueInDays: 3,
    mine: true,
  },
  { title: 'Review the budget', category: 'TODO', priority: 'URGENT', dueInDays: 0 },
  { title: 'Collect feedback after launch', category: 'TODO', priority: 'LOW', dueInDays: null },
];

/**
 * Creates a small, simple-mode example project with a handful of tasks, so a
 * first-time user can see how the board works. Uses the regular project and
 * task APIs.
 */
export const useCreateSampleProject = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<WorkProject> => {
      const project = await createWorkProject({
        name: 'Sample project',
        key_prefix: 'SMPL',
        description: 'An example to explore. Delete it from project settings when you are done.',
        color: '#0891b2',
        sprints_enabled: false,
      });
      const board = await getWorkBoard(project.id);
      const statusFor = (category: WorkStatusCategory) =>
        board.statuses.find((s) => s.category === category)?.id;
      const me = getAuthUser()?.id ?? null;
      for (const task of SAMPLE_TASKS) {
        await createWorkTask(project.id, {
          title: task.title,
          status_id: statusFor(task.category),
          priority: task.priority,
          task_type: 'TASK',
          assignee_id: task.mine ? me : null,
          due_date:
            task.dueInDays === null
              ? null
              : moment().add(task.dueInDays, 'days').format('YYYY-MM-DD'),
        });
      }
      return project;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workKeys.projects() });
      void queryClient.invalidateQueries({ queryKey: workKeys.myFocus() });
    },
    onError: (error) => toastWorkError(error, 'Could not create the sample project.'),
  });
};
