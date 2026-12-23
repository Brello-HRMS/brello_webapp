import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ArrowDown, ArrowUp, GripVertical, Trash2 } from 'lucide-react';

import { PickerMenu } from '../shared/PickerMenu';
import { STATUS_CATEGORY_META, WORK_COLOR_SWATCHES } from '../../utils/workMeta';
import { cx } from '../../utils/cx';

import { CATEGORY_ORDER } from './statusMeta';
import styles from './Settings.module.scss';

import type { UpdateWorkStatusPayload } from '../../api/workApi';
import type { WorkStatusCategory, WorkWorkflowStatus } from '../../types/workTypes';

interface StatusRowProps {
  status: WorkWorkflowStatus;
  index: number;
  total: number;
  taskCount: number;
  canEdit: boolean;
  canDelete: boolean;
  onUpdate: (payload: UpdateWorkStatusPayload) => void;
  onMove: (direction: -1 | 1) => void;
  onDelete: () => void;
}

export const StatusRow = ({
  status,
  index,
  total,
  taskCount,
  canEdit,
  canDelete,
  onUpdate,
  onMove,
  onDelete,
}: StatusRowProps) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: status.id,
    disabled: !canEdit,
  });

  const style = { transform: CSS.Transform.toString(transform), transition };

  function commitName(value: string) {
    const name = value.trim();
    if (name && name !== status.name) onUpdate({ name });
  }

  function commitWip(value: string) {
    const next = value === '' ? null : Math.max(0, Math.floor(Number(value)));
    if (next !== null && Number.isNaN(next)) return;
    if (next !== status.wip_limit) onUpdate({ wip_limit: next });
  }

  return (
    <tr ref={setNodeRef} style={style} className={cx(isDragging && styles.rowDragging)}>
      <td className={styles.handleCell}>
        {canEdit && (
          <button
            type="button"
            className={styles.dragHandle}
            aria-label={`Drag to reorder ${status.name}`}
            {...attributes}
            {...listeners}
          >
            <GripVertical size={14} />
          </button>
        )}
      </td>
      <td>
        <div className={styles.nameCell}>
          <PickerMenu
            value={status.color}
            disabled={!canEdit}
            ariaLabel={`Color for ${status.name}`}
            options={WORK_COLOR_SWATCHES.map((c) => ({
              value: c,
              label: c,
              icon: <span className={styles.swatchStatic} style={{ backgroundColor: c }} />,
            }))}
            onChange={(color) => color !== status.color && onUpdate({ color })}
            trigger={() => (
              <span className={styles.swatchButton} style={{ backgroundColor: status.color }} />
            )}
          />
          <input
            key={status.name}
            className={styles.cellInput}
            defaultValue={status.name}
            disabled={!canEdit}
            maxLength={80}
            aria-label="Status name"
            onBlur={(e) => commitName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
              if (e.key === 'Escape') {
                e.currentTarget.value = status.name;
                e.currentTarget.blur();
              }
            }}
          />
          {status.is_default && (
            <span className={styles.badge} title="New tasks start in this status">
              Default
            </span>
          )}
        </div>
      </td>
      <td>
        <select
          className={styles.cellSelect}
          value={status.category}
          disabled={!canEdit}
          aria-label={`Category for ${status.name}`}
          title={STATUS_CATEGORY_META[status.category].hint}
          onChange={(e) => onUpdate({ category: e.target.value as WorkStatusCategory })}
        >
          {CATEGORY_ORDER.map((c) => (
            <option key={c} value={c}>
              {STATUS_CATEGORY_META[c].label}
            </option>
          ))}
        </select>
      </td>
      <td>
        <input
          key={String(status.wip_limit)}
          type="number"
          min={0}
          className={cx(styles.cellInput, styles.cellNumber)}
          defaultValue={status.wip_limit ?? ''}
          placeholder="None"
          disabled={!canEdit}
          aria-label={`WIP limit for ${status.name}`}
          onBlur={(e) => commitWip(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        />
      </td>
      <td className={styles.centerCell}>
        <input
          type="checkbox"
          className={styles.checkbox}
          checked={status.require_resolution}
          disabled={!canEdit}
          aria-label={`Require a resolution before moving to ${status.name}`}
          onChange={(e) => onUpdate({ require_resolution: e.target.checked })}
        />
      </td>
      <td className={styles.numCell}>{taskCount}</td>
      <td className={styles.actionsCell}>
        {canEdit && (
          <>
            <button
              type="button"
              className={styles.iconButton}
              disabled={index === 0}
              onClick={() => onMove(-1)}
              aria-label={`Move ${status.name} up`}
            >
              <ArrowUp size={14} />
            </button>
            <button
              type="button"
              className={styles.iconButton}
              disabled={index === total - 1}
              onClick={() => onMove(1)}
              aria-label={`Move ${status.name} down`}
            >
              <ArrowDown size={14} />
            </button>
          </>
        )}
        {canDelete && (
          <button
            type="button"
            className={cx(styles.iconButton, styles.iconButtonDanger)}
            onClick={onDelete}
            aria-label={`Delete ${status.name}`}
          >
            <Trash2 size={14} />
          </button>
        )}
      </td>
    </tr>
  );
};
