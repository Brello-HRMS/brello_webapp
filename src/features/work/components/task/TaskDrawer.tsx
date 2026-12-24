import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookmarkPlus,
  ChevronRight,
  Copy,
  CopyPlus,
  Flag,
  Hash,
  Link2,
  MoreHorizontal,
  Trash2,
  X,
} from 'lucide-react';

import { useWorkBoard } from '../../hooks/useWorkBoard';
import { useWorkTaskDetail } from '../../hooks/useWorkTaskDetail';
import {
  useCloneWorkTask,
  useDeleteWorkTask,
  useUpdateWorkTask,
} from '../../hooks/useWorkTaskMutations';
import { useWorkPermissions } from '../../hooks/useWorkPermissions';
import { useTaskStatusChange } from '../../hooks/useTaskStatusChange';
import { showToast } from '../../../ToastFeature/ShowToast';
import { PickerMenu } from '../shared/PickerMenu';
import { TaskTypeIcon } from '../shared/WorkBadges';
import { WorkEmptyState, WorkSkeleton } from '../shared/WorkStates';
import { ResolutionModal } from '../shared/ResolutionModal';
import { BlockedDoneDialog } from '../shared/BlockedDoneDialog';

import { SaveAsTemplateModal } from './SaveAsTemplateModal';
import { TaskActivity } from './TaskActivity';
import { TaskDescription } from './TaskDescription';
import { TaskDetailsPanel } from './TaskDetailsPanel';
import { TaskExtras } from './TaskExtras';
import { TaskStatusControl } from './TaskStatusControl';
import { TaskTitle } from './TaskTitle';
import styles from './TaskDrawer.module.scss';

interface TaskDrawerProps {
  projectId: string;
  taskId: string;
  onClose: () => void;
  onOpenTask: (taskId: string) => void;
}

export const TaskDrawer = ({ projectId, taskId, onClose, onOpenTask }: TaskDrawerProps) => {
  const { data, isLoading, isError } = useWorkTaskDetail(taskId);
  const boardData = useWorkBoard(projectId);
  const { statusById, taskById } = boardData;
  const { canEdit, canCreate, canDelete } = useWorkPermissions();
  const updateTask = useUpdateWorkTask(projectId);
  const cloneTask = useCloneWorkTask(projectId);
  // Deletes at once; the toast offers Undo instead of a confirm dialog
  const deleteTask = useDeleteWorkTask(projectId, { undoable: true });
  const [savingTemplate, setSavingTemplate] = useState(false);
  const { changeStatus, promptResolution, resolutionPrompt, blockedPrompt } = useTaskStatusChange(
    projectId,
    statusById,
  );
  // Escape closes the drawer (pickers stop propagation while they are open)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Nested dialogs mark Escape as handled so it only closes them
      if (e.defaultPrevented) return;
      if (e.key === 'Escape' && !resolutionPrompt.isOpen && !savingTemplate) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, resolutionPrompt.isOpen, savingTemplate]);

  const task = data?.task;
  const parent = task?.parent_task_id ? taskById.get(task.parent_task_id) : undefined;
  const epic = task?.epic_id ? taskById.get(task.epic_id) : undefined;

  function copyLink() {
    // Key links survive the task moving view and still open after a key rename
    const url = task
      ? `${window.location.origin}/work/browse/${task.task_key}`
      : `${window.location.origin}/work/${projectId}?task=${taskId}`;
    void navigator.clipboard.writeText(url).then(() => showToast('Link copied', 'success'));
  }

  function copyKey() {
    if (!task) return;
    void navigator.clipboard
      .writeText(task.task_key)
      .then(() => showToast(`${task.task_key} copied`, 'success'));
  }

  function handleMenu(action: string) {
    if (!task) return;
    if (action === 'flag') {
      updateTask.mutate({ taskId: task.id, payload: { is_flagged: !task.is_flagged } });
    } else if (action === 'clone') {
      cloneTask.mutate(task.id, { onSuccess: (clone) => onOpenTask(clone.id) });
    } else if (action === 'template') {
      setSavingTemplate(true);
    } else if (action === 'copy') {
      copyLink();
    } else if (action === 'copy-key') {
      copyKey();
    } else if (action === 'delete') {
      // The request goes out now; Undo in the toast restores the task
      deleteTask.mutate(task.id);
      onClose();
    }
  }

  const menuOptions = [
    ...(canEdit
      ? [
          {
            value: 'flag',
            label: task?.is_flagged ? 'Remove flag' : 'Add flag',
            icon: <Flag size={14} />,
          },
        ]
      : []),
    ...(canCreate
      ? [
          { value: 'clone', label: 'Clone', icon: <CopyPlus size={14} /> },
          ...(task?.task_type !== 'SUB_ITEM'
            ? [{ value: 'template', label: 'Save as template', icon: <BookmarkPlus size={14} /> }]
            : []),
        ]
      : []),
    { value: 'copy', label: 'Copy link', icon: <Copy size={14} /> },
    {
      value: 'copy-key',
      label: task ? `Copy ${task.task_key}` : 'Copy key',
      icon: <Hash size={14} />,
    },
    ...(canDelete ? [{ value: 'delete', label: 'Delete', icon: <Trash2 size={14} /> }] : []),
  ];

  return createPortal(
    <div className={styles.overlay} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside
        className={styles.drawer}
        role="dialog"
        aria-modal="true"
        aria-label={task ? `${task.task_key} ${task.title}` : 'Task details'}
      >
        <header className={styles.header}>
          <nav className={styles.crumbs} aria-label="Task hierarchy">
            {epic && (
              <>
                <button type="button" onClick={() => onOpenTask(epic.id)} className={styles.crumb}>
                  <TaskTypeIcon type="EPIC" size={12} />
                  {epic.task_key}
                </button>
                <ChevronRight size={14} aria-hidden />
              </>
            )}
            {parent && (
              <>
                <button
                  type="button"
                  onClick={() => onOpenTask(parent.id)}
                  className={styles.crumb}
                >
                  <TaskTypeIcon type={parent.task_type} size={12} />
                  {parent.task_key}
                </button>
                <ChevronRight size={14} aria-hidden />
              </>
            )}
            {task && (
              <span className={styles.crumbCurrent}>
                <TaskTypeIcon type={task.task_type} size={12} />
                {task.task_key}
              </span>
            )}
          </nav>
          <div className={styles.headerActions}>
            <button
              type="button"
              className={styles.iconButton}
              onClick={copyLink}
              title="Copy link"
            >
              <Link2 size={16} />
            </button>
            {task && (
              <PickerMenu
                value={null}
                align="right"
                options={menuOptions}
                onChange={handleMenu}
                ariaLabel="More actions"
                trigger={() => (
                  <span className={styles.iconButton}>
                    <MoreHorizontal size={16} />
                  </span>
                )}
              />
            )}
            <button
              type="button"
              className={styles.iconButton}
              onClick={onClose}
              aria-label="Close"
            >
              <X size={18} />
            </button>
          </div>
        </header>

        {isLoading && (
          <div className={styles.loading}>
            <WorkSkeleton rows={8} />
          </div>
        )}

        {isError && (
          <WorkEmptyState
            title="This task could not be opened"
            description="It may have been deleted or moved."
          />
        )}

        {task && data && (
          <div className={styles.body}>
            <main className={styles.main}>
              {task.is_flagged && (
                <div className={styles.flagBanner} role="status">
                  <Flag size={14} fill="currentColor" aria-hidden /> Flagged — this task needs
                  attention
                </div>
              )}
              <TaskTitle task={task} canEdit={canEdit} projectId={projectId} />
              <TaskStatusControl
                projectId={projectId}
                task={task}
                canEdit={canEdit}
                onStatusChange={(statusId) => changeStatus(task, statusId)}
                onCloseAs={(statusId) => promptResolution(task, statusId)}
              />
              <TaskDescription task={task} canEdit={canEdit} projectId={projectId} />
              <TaskExtras
                key={task.id}
                projectId={projectId}
                task={task}
                subItems={data.subItems}
                canCreate={canCreate}
                canEdit={canEdit}
                onOpenTask={onOpenTask}
              />
              <TaskActivity
                taskId={task.id}
                comments={data.comments}
                activities={data.activities}
                memberById={boardData.memberById}
                statusById={statusById}
              />
            </main>

            <TaskDetailsPanel key={task.id} projectId={projectId} task={task} canEdit={canEdit} />
          </div>
        )}
      </aside>

      <ResolutionModal {...resolutionPrompt} />
      <BlockedDoneDialog {...blockedPrompt} />
      {savingTemplate && task && (
        <SaveAsTemplateModal
          projectId={projectId}
          task={task}
          onClose={() => setSavingTemplate(false)}
        />
      )}
    </div>,
    document.body,
  );
};
