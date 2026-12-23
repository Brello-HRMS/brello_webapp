import { useState } from 'react';
import { Link2, ListChecks, Paperclip, Plus } from 'lucide-react';

import { useTaskAttachments, useWorkLinks } from '../../hooks/useWorkTaskDetail';
import { PickerMenu } from '../shared/PickerMenu';

import { TaskAttachments } from './TaskAttachments';
import { TaskLinks } from './TaskLinks';
import { TaskSubItems } from './TaskSubItems';
import styles from './TaskDrawer.module.scss';

import type { WorkTask } from '../../types/workTypes';

type ExtraId = 'subitems' | 'links' | 'attachments';

interface TaskExtrasProps {
  projectId: string;
  task: WorkTask;
  subItems: WorkTask[];
  canCreate: boolean;
  canEdit: boolean;
  onOpenTask: (taskId: string) => void;
}

/**
 * Sub-items, linked tasks and attachments show only when they have content.
 * One "+ Add" menu opens whichever the user needs. Remount per task.
 */
export const TaskExtras = ({
  projectId,
  task,
  subItems,
  canCreate,
  canEdit,
  onOpenTask,
}: TaskExtrasProps) => {
  const { data: links = [] } = useWorkLinks(projectId);
  const { data: attachments = [] } = useTaskAttachments(task.id);
  const [opened, setOpened] = useState<ExtraId | null>(null);

  const hasLinks = links.some((l) => l.source_task_id === task.id || l.target_task_id === task.id);
  const canHaveSubItems = task.task_type !== 'SUB_ITEM';

  const showSubItems = canHaveSubItems && (subItems.length > 0 || opened === 'subitems');
  const showLinks = hasLinks || opened === 'links';
  const showAttachments = attachments.length > 0 || opened === 'attachments';

  const addOptions = [
    ...(canHaveSubItems && canCreate && !showSubItems
      ? [{ value: 'subitems', label: 'Sub-item', icon: <ListChecks size={14} /> }]
      : []),
    ...(canEdit && !showLinks
      ? [{ value: 'links', label: 'Linked task', icon: <Link2 size={14} /> }]
      : []),
    ...(canEdit && !showAttachments
      ? [{ value: 'attachments', label: 'Attachment', icon: <Paperclip size={14} /> }]
      : []),
  ];

  return (
    <>
      {showSubItems && (
        <TaskSubItems
          projectId={projectId}
          parent={task}
          subItems={subItems}
          canCreate={canCreate}
          canEdit={canEdit}
          onOpenTask={onOpenTask}
          autoAdd={opened === 'subitems'}
        />
      )}
      {showLinks && (
        <TaskLinks
          projectId={projectId}
          task={task}
          canEdit={canEdit}
          onOpenTask={onOpenTask}
          autoAdd={opened === 'links'}
        />
      )}
      {showAttachments && <TaskAttachments taskId={task.id} canEdit={canEdit} />}

      {addOptions.length > 0 && (
        <PickerMenu
          value={null}
          options={addOptions}
          onChange={(v) => setOpened(v as ExtraId)}
          ariaLabel="Add sub-item, link or attachment"
          className={styles.addFieldPicker}
          trigger={() => (
            <span className={styles.addLink}>
              <Plus size={14} aria-hidden /> Add
            </span>
          )}
        />
      )}
    </>
  );
};
