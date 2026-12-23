import { useMemo, useState, type FormEvent } from 'react';
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { Plus } from 'lucide-react';

import { useWorkBoard } from '../../hooks/useWorkBoard';
import {
  useCreateWorkStatus,
  useDeleteWorkStatus,
  useUpdateWorkStatus,
} from '../../hooks/useWorkProjectResources';
import { useWorkPermissions } from '../../hooks/useWorkPermissions';
import { PickerMenu } from '../shared/PickerMenu';
import { STATUS_CATEGORY_META, WORK_COLOR_SWATCHES } from '../../utils/workMeta';

import { StatusRow } from './StatusRow';
import { CATEGORY_ORDER } from './statusMeta';
import { TransitionsMatrix } from './TransitionsMatrix';
import { ConfirmDialog } from './ConfirmDialog';
import styles from './Settings.module.scss';

import type { WorkStatusCategory, WorkWorkflowStatus } from '../../types/workTypes';

export const WorkflowSection = ({ projectId }: { projectId: string }) => {
  const { statuses, topLevelTasks } = useWorkBoard(projectId);
  const { canCreate, canEdit, canDelete } = useWorkPermissions();
  const createStatus = useCreateWorkStatus(projectId);
  const updateStatus = useUpdateWorkStatus(projectId);
  const deleteStatus = useDeleteWorkStatus(projectId);

  // Order shown while a reorder is being persisted
  const [pendingOrder, setPendingOrder] = useState<string[] | null>(null);
  const [toDelete, setToDelete] = useState<WorkWorkflowStatus | null>(null);
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<WorkStatusCategory>('TODO');
  const [newColor, setNewColor] = useState(WORK_COLOR_SWATCHES[1]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const taskCounts = useMemo(() => {
    const counts = new Map<string, number>();
    topLevelTasks.forEach((t) => counts.set(t.status_id, (counts.get(t.status_id) ?? 0) + 1));
    return counts;
  }, [topLevelTasks]);

  const ordered = useMemo(() => {
    if (!pendingOrder) return statuses;
    const byId = new Map(statuses.map((s) => [s.id, s]));
    return pendingOrder.map((id) => byId.get(id)).filter((s): s is WorkWorkflowStatus => !!s);
  }, [statuses, pendingOrder]);

  async function persistOrder(nextIds: string[]) {
    setPendingOrder(nextIds);
    const byId = new Map(statuses.map((s) => [s.id, s]));
    const changes = nextIds
      .map((id, index) => ({ status: byId.get(id), index }))
      .filter(({ status, index }) => status && status.position !== index);
    try {
      await Promise.all(
        changes.map(({ status, index }) =>
          updateStatus.mutateAsync({ statusId: status!.id, payload: { position: index } }),
        ),
      );
    } finally {
      setPendingOrder(null);
    }
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const ids = ordered.map((s) => s.id);
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from < 0 || to < 0) return;
    void persistOrder(arrayMove(ids, from, to));
  }

  function handleMove(index: number, direction: -1 | 1) {
    const ids = ordered.map((s) => s.id);
    const target = index + direction;
    if (target < 0 || target >= ids.length) return;
    void persistOrder(arrayMove(ids, index, target));
  }

  function handleAdd(e: FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    createStatus.mutate(
      { name, category: newCategory, color: newColor },
      { onSuccess: () => setNewName('') },
    );
  }

  const deleteCount = toDelete ? (taskCounts.get(toDelete.id) ?? 0) : 0;

  return (
    <section aria-labelledby="settings-workflow-title" className={styles.stack}>
      <header className={styles.sectionHeader}>
        <div>
          <h2 id="settings-workflow-title" className={styles.sectionTitle}>
            Workflow
          </h2>
          <p className={styles.sectionHint}>
            Statuses become board columns, in this order. The category decides how a status counts
            in progress, velocity and burndown.
          </p>
        </div>
      </header>

      <div className={styles.tableWrap}>
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th aria-label="Reorder" />
                <th>Status</th>
                <th>Category</th>
                <th>WIP limit</th>
                <th className={styles.centerCell}>Needs resolution</th>
                <th className={styles.numCell}>Tasks</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <SortableContext
              items={ordered.map((s) => s.id)}
              strategy={verticalListSortingStrategy}
            >
              <tbody>
                {ordered.map((status, index) => (
                  <StatusRow
                    key={status.id}
                    status={status}
                    index={index}
                    total={ordered.length}
                    taskCount={taskCounts.get(status.id) ?? 0}
                    canEdit={canEdit}
                    canDelete={canDelete}
                    onUpdate={(payload) => updateStatus.mutate({ statusId: status.id, payload })}
                    onMove={(dir) => handleMove(index, dir)}
                    onDelete={() => setToDelete(status)}
                  />
                ))}
              </tbody>
            </SortableContext>
          </table>
        </DndContext>
      </div>

      {canCreate && (
        <form className={styles.addRow} onSubmit={handleAdd} aria-label="Add a status">
          <PickerMenu
            value={newColor}
            ariaLabel="New status color"
            options={WORK_COLOR_SWATCHES.map((c) => ({
              value: c,
              label: c,
              icon: <span className={styles.swatchStatic} style={{ backgroundColor: c }} />,
            }))}
            onChange={setNewColor}
            trigger={() => (
              <span className={styles.swatchButton} style={{ backgroundColor: newColor }} />
            )}
          />
          <input
            className={styles.cellInput}
            value={newName}
            maxLength={80}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New status name, e.g. QA"
            aria-label="New status name"
          />
          <select
            className={styles.cellSelect}
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value as WorkStatusCategory)}
            aria-label="New status category"
          >
            {CATEGORY_ORDER.map((c) => (
              <option key={c} value={c}>
                {STATUS_CATEGORY_META[c].label}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className={styles.primaryButton}
            disabled={!newName.trim() || createStatus.isPending}
          >
            <Plus size={14} aria-hidden />
            Add status
          </button>
        </form>
      )}

      <p className={styles.smallNote}>
        The default status (where new tasks start) can&apos;t be changed here yet.
      </p>

      <TransitionsMatrix projectId={projectId} statuses={ordered} canEdit={canEdit} />

      <ConfirmDialog
        isOpen={!!toDelete}
        title={`Delete “${toDelete?.name ?? ''}”?`}
        description={
          deleteCount > 0 ? (
            <>
              {deleteCount} {deleteCount === 1 ? 'task is' : 'tasks are'} in this status. Move them
              to another status first — the server won&apos;t delete a status that still has tasks.
            </>
          ) : (
            'The column disappears from the board. This cannot be undone.'
          )
        }
        isLoading={deleteStatus.isPending}
        onClose={() => setToDelete(null)}
        onConfirm={() =>
          toDelete && deleteStatus.mutate(toDelete.id, { onSettled: () => setToDelete(null) })
        }
      />
    </section>
  );
};
