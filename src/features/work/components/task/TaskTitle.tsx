import { useState } from 'react';

import { useUpdateWorkTask } from '../../hooks/useWorkTaskMutations';

import styles from './TaskDrawer.module.scss';

import type { WorkTask } from '../../types/workTypes';

interface TaskTitleProps {
  task: WorkTask;
  projectId: string;
  canEdit: boolean;
}

export const TaskTitle = ({ task, projectId, canEdit }: TaskTitleProps) => {
  const updateTask = useUpdateWorkTask(projectId);
  const [draft, setDraft] = useState<string | null>(null);

  function commit() {
    const next = draft?.trim();
    setDraft(null);
    if (next && next !== task.title) {
      updateTask.mutate({ taskId: task.id, payload: { title: next } });
    }
  }

  if (!canEdit) return <h2 className={styles.title}>{task.title}</h2>;

  return (
    <textarea
      className={styles.titleInput}
      value={draft ?? task.title}
      rows={1}
      maxLength={255}
      aria-label="Task title"
      onChange={(e) => setDraft(e.target.value.replace(/\n/g, ''))}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          (e.target as HTMLTextAreaElement).blur();
        }
        if (e.key === 'Escape') {
          e.stopPropagation();
          setDraft(null);
          (e.target as HTMLTextAreaElement).blur();
        }
      }}
      ref={(el) => {
        if (el) {
          el.style.height = 'auto';
          el.style.height = `${el.scrollHeight}px`;
        }
      }}
    />
  );
};
