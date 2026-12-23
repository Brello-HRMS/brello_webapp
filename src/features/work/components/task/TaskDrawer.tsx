import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronRight, Copy, CopyPlus, Flag, Link2, MoreHorizontal, Trash2, X } from 'lucide-react';

import { WarningModal } from '../../../../components/common/WarningModal/WarningModal';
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

import { TaskActivity } from './TaskActivity';
import { TaskAttachments } from './TaskAttachments';
import { TaskDescription } from './TaskDescription';
import { TaskDetailsPanel } from './TaskDetailsPanel';
import { TaskLinks } from './TaskLinks';
import { TaskSubItems } from './TaskSubItems';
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
  const deleteTask = useDeleteWorkTask(projectId);
  const { changeStatus, resolutionPrompt, blockedPrompt } = useTaskStatusChange(
    projectId,
    statusById,
  );
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Escape closes the drawer (pickers stop propagation while they are open)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Nested dialogs mark Escape as handled so it only closes them
      if (e.defaultPrevented) return;
      if (e.key === 'Escape' && !confirmDelete && !resolutionPrompt.isOpen) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, confirmDelete, resolutionPrompt.isOpen]);

  const task = data?.task;
  const parent = task?.parent_task_id ? taskById.get(task.parent_task_id) : undefined;
  const epic = task?.epic_id ? taskById.get(task.epic_id) : undefined;

  function copyLink() {
    const url = `${window.location.origin}/work/${projectId}/board?task=${taskId}`;
    void navigator.clipboard.writeText(url).then(() => showToast('Link copied', 'success'));
  }

  function handleMenu(action: string) {
    if (!task) return;
    if (action === 'flag') {
      updateTask.mutate({ taskId: task.id, payload: { is_flagged: !task.is_flagged } });
    } else if (action === 'clone') {
      cloneTask.mutate(task.id, { onSuccess: (clone) => onOpenTask(clone.id) });
    } else if (action === 'copy') {
      copyLink();
    } else if (action === 'delete') {
      setConfirmDelete(true);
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
    ...(canCreate ? [{ value: 'clone', label: 'Clone', icon: <CopyPlus size={14} /> }] : []),
    { value: 'copy', label: 'Copy link', icon: <Copy size={14} /> },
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
                  <Flag size={14} fill="currentColor" aria-hidden /> Flagged — this item needs
                  attention
                </div>
              )}
              <TaskTitle task={task} canEdit={canEdit} projectId={projectId} />
              <TaskDescription task={task} canEdit={canEdit} projectId={projectId} />
              {task.task_type !== 'SUB_ITEM' && (
                <TaskSubItems
                  projectId={projectId}
                  parent={task}
                  subItems={data.subItems}
                  canCreate={canCreate}
                  canEdit={canEdit}
                  onOpenTask={onOpenTask}
                />
              )}
              <TaskLinks
                projectId={projectId}
                task={task}
                canEdit={canEdit}
                onOpenTask={onOpenTask}
              />
              <TaskAttachments taskId={task.id} canEdit={canEdit} />
              <TaskActivity
                taskId={task.id}
                comments={data.comments}
                activities={data.activities}
                memberById={boardData.memberById}
                statusById={statusById}
              />
            </main>

            <TaskDetailsPanel
              projectId={projectId}
              task={task}
              canEdit={canEdit}
              onStatusChange={(statusId) => changeStatus(task, statusId)}
            />
          </div>
        )}
      </aside>

      <WarningModal
        isOpen={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={`Delete ${task?.task_key ?? 'task'}?`}
        description="The task, its comments and its history will no longer be visible. Sub-items are not deleted."
        actionLabel="Delete"
        actionVariant="danger"
        isActionLoading={deleteTask.isPending}
        onAction={() =>
          task &&
          deleteTask.mutate(task.id, {
            onSuccess: () => {
              setConfirmDelete(false);
              onClose();
            },
          })
        }
      />
      <ResolutionModal {...resolutionPrompt} />
      <BlockedDoneDialog {...blockedPrompt} />
    </div>,
    document.body,
  );
};
