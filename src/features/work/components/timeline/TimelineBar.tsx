import { useRef, useState, type PointerEvent } from 'react';

import { cx } from '../../utils/cx';

import { clampDelta, type DaySpan, type DragMode } from './timelineUtils';
import styles from './Timeline.module.scss';

interface TimelineBarProps {
  span: DaySpan;
  left: number;
  width: number;
  dayWidth: number;
  color: string;
  label: string;
  isDone?: boolean;
  /** Derived bars (epic roll-ups) are lighter and cannot be dragged */
  variant?: 'task' | 'summary';
  canDrag: boolean;
  onOpen: () => void;
  onCommit: (mode: DragMode, deltaDays: number) => void;
}

/** Pixels of pointer travel before a press becomes a drag */
const DRAG_THRESHOLD = 3;
/** Minimum width (px) before the title is drawn inside the bar */
const MIN_LABEL_WIDTH = 56;

interface DragState {
  mode: DragMode;
  startX: number;
  moved: boolean;
}

export const TimelineBar = ({
  span,
  left,
  width,
  dayWidth,
  color,
  label,
  isDone = false,
  variant = 'task',
  canDrag,
  onOpen,
  onCommit,
}: TimelineBarProps) => {
  const dragRef = useRef<DragState | null>(null);
  const [preview, setPreview] = useState<{ mode: DragMode; delta: number } | null>(null);

  function handlePointerDown(e: PointerEvent<HTMLElement>, mode: DragMode) {
    if (!canDrag || e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { mode, startX: e.clientX, moved: false };
  }

  function handlePointerMove(e: PointerEvent<HTMLElement>) {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.startX;
    if (!drag.moved && Math.abs(dx) < DRAG_THRESHOLD) return;
    drag.moved = true;
    const delta = clampDelta(span, drag.mode, Math.round(dx / dayWidth));
    setPreview({ mode: drag.mode, delta });
  }

  function handlePointerUp() {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag) return;
    if (drag.moved && preview && preview.delta !== 0) onCommit(drag.mode, preview.delta);
    else if (!drag.moved && drag.mode === 'move') onOpen();
    setPreview(null);
  }

  const shift = preview?.delta ?? 0;
  const previewLeft =
    preview?.mode === 'move' || preview?.mode === 'start' ? left + shift * dayWidth : left;
  const previewWidth =
    preview?.mode === 'start'
      ? width - shift * dayWidth
      : preview?.mode === 'end'
        ? width + shift * dayWidth
        : width;

  const pointerHandlers = canDrag
    ? {
        onPointerMove: handlePointerMove,
        onPointerUp: handlePointerUp,
        onPointerCancel: handlePointerUp,
      }
    : {};

  return (
    <div
      className={cx(
        styles.bar,
        variant === 'summary' && styles.barSummary,
        isDone && styles.barDone,
        canDrag && styles.barDraggable,
        preview && styles.barDragging,
      )}
      style={{
        left: previewLeft,
        width: Math.max(previewWidth, dayWidth),
        ...(variant === 'summary' ? { borderColor: color, color } : { backgroundColor: color }),
      }}
      title={`${label} · ${span.start} → ${span.end}`}
      {...pointerHandlers}
    >
      <button
        type="button"
        className={styles.barBody}
        onPointerDown={(e) => handlePointerDown(e, 'move')}
        onClick={(e) => {
          // Pointer interactions are handled above; this keeps keyboard access
          if (e.detail === 0) onOpen();
          else if (!canDrag) onOpen();
        }}
        aria-label={`Open ${label}`}
      >
        {previewWidth >= MIN_LABEL_WIDTH && <span className={styles.barLabel}>{label}</span>}
      </button>
      {canDrag && (
        <>
          <span
            className={cx(styles.barHandle, styles.barHandleStart)}
            onPointerDown={(e) => handlePointerDown(e, 'start')}
            aria-hidden
          />
          <span
            className={cx(styles.barHandle, styles.barHandleEnd)}
            onPointerDown={(e) => handlePointerDown(e, 'end')}
            aria-hidden
          />
        </>
      )}
    </div>
  );
};
