import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import moment from 'moment';
import { CalendarRange, ChevronDown, ChevronRight, Crosshair } from 'lucide-react';

import { useWorkBoard } from '../../hooks/useWorkBoard';
import { useWorkPermissions } from '../../hooks/useWorkPermissions';
import { useUpdateWorkTask } from '../../hooks/useWorkTaskMutations';
import { cx } from '../../utils/cx';
import { useWorkProjectContext } from '../layout/workOutletContext';
import { MemberAvatar, TaskTypeIcon } from '../shared/WorkBadges';
import { WorkEmptyState, WorkErrorState, WorkSkeleton } from '../shared/WorkStates';

import { TimelineBar } from './TimelineBar';
import { TimelineGrid, TimelineScale } from './TimelineScale';
import {
  buildScale,
  computeRange,
  dayIndex,
  dragPatch,
  ISO,
  LEFT_PANE_WIDTH,
  ZOOM_CONFIG,
  type DaySpan,
  type DragMode,
  type TimelineZoom,
} from './timelineUtils';
import { UnscheduledList } from './UnscheduledList';
import { useTimelineGroups } from './useTimelineGroups';
import styles from './Timeline.module.scss';

import type { UpdateWorkTaskPayload } from '../../api/workApi';
import type { WorkTask } from '../../types/workTypes';

const EPIC_COLOR = '#7c3aed';

export const TimelineView = () => {
  const { projectId, filters, openTask, openCreate } = useWorkProjectContext();
  const { topLevelTasks, statusById, memberById, doneStatusIds, isLoading, isError, refetch } =
    useWorkBoard(projectId);
  const updateTask = useUpdateWorkTask(projectId);
  const { canEdit, canCreate } = useWorkPermissions();

  const [zoom, setZoom] = useState<TimelineZoom>('weeks');
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const scrollerRef = useRef<HTMLDivElement>(null);

  const { groups, unscheduled, spans } = useTimelineGroups(topLevelTasks, filters, doneStatusIds);
  const cfg = ZOOM_CONFIG[zoom];
  const range = useMemo(() => computeRange(spans, zoom), [spans, zoom]);
  const [scaleTop, scaleBottom] = useMemo(() => buildScale(range, zoom), [range, zoom]);
  const totalWidth = range.totalDays * cfg.dayWidth;
  const todayIndex = dayIndex(range, moment().format(ISO));
  const todayLeft =
    todayIndex >= 0 && todayIndex < range.totalDays ? todayIndex * cfg.dayWidth : null;

  function scrollToToday(behavior: ScrollBehavior = 'smooth') {
    const el = scrollerRef.current;
    if (!el || todayLeft === null) return;
    const visible = el.clientWidth - LEFT_PANE_WIDTH;
    el.scrollTo({ left: Math.max(0, todayLeft - visible / 3), behavior });
  }

  // Centre on today whenever the scale changes (first render, zoom switch)
  useLayoutEffect(() => {
    scrollToToday('auto');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom, isLoading]);

  function barGeometry(span: DaySpan) {
    const start = dayIndex(range, span.start);
    const end = dayIndex(range, span.end);
    return { left: start * cfg.dayWidth, width: (end - start + 1) * cfg.dayWidth };
  }

  function commitDrag(task: WorkTask, mode: DragMode, delta: number) {
    const patch = dragPatch(task, mode, delta);
    if (patch) updateTask.mutate({ taskId: task.id, payload: patch });
  }

  function schedule(taskId: string, payload: UpdateWorkTaskPayload) {
    updateTask.mutate({ taskId, payload });
  }

  function toggleGroup(id: string) {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  if (isLoading) return <WorkSkeleton rows={8} />;
  if (isError) return <WorkErrorState onRetry={() => void refetch()} />;

  const nothingScheduled = groups.length === 0;
  if (nothingScheduled && unscheduled.length === 0) {
    return (
      <WorkEmptyState
        icon={<CalendarRange size={32} />}
        title="Nothing on the timeline yet"
        description="Give work a start or due date and it appears here as a bar you can drag to reschedule."
        action={
          canCreate ? (
            <button type="button" className={styles.linkButton} onClick={() => openCreate()}>
              Create a task
            </button>
          ) : undefined
        }
      />
    );
  }

  const renderTaskRow = (task: WorkTask, span: DaySpan) => {
    const status = statusById.get(task.status_id);
    const { left, width } = barGeometry(span);
    return (
      <div key={task.id} className={styles.row}>
        <div className={styles.rowLabel}>
          <TaskTypeIcon type={task.task_type} />
          <button type="button" className={styles.rowLabelButton} onClick={() => openTask(task.id)}>
            <span className={styles.rowKey}>{task.task_key}</span>
            <span className={styles.rowTitle}>{task.title}</span>
          </button>
          <MemberAvatar
            member={task.assignee_id ? memberById.get(task.assignee_id) : null}
            size="xs"
          />
        </div>
        <div className={styles.track} style={{ width: totalWidth }}>
          <TimelineBar
            span={span}
            left={left}
            width={width}
            dayWidth={cfg.dayWidth}
            color={status?.color ?? '#64748b'}
            label={task.title}
            isDone={doneStatusIds.has(task.status_id)}
            canDrag={canEdit}
            onOpen={() => openTask(task.id)}
            onCommit={(mode, delta) => commitDrag(task, mode, delta)}
          />
        </div>
      </div>
    );
  };

  return (
    <div className={styles.view}>
      <div className={styles.toolbar}>
        <div className={styles.zoom} role="radiogroup" aria-label="Zoom">
          {(Object.keys(ZOOM_CONFIG) as TimelineZoom[]).map((z) => (
            <button
              key={z}
              type="button"
              role="radio"
              aria-checked={zoom === z}
              className={cx(styles.zoomOption, zoom === z && styles.zoomOptionActive)}
              onClick={() => setZoom(z)}
            >
              {ZOOM_CONFIG[z].label}
            </button>
          ))}
        </div>
        <button type="button" className={styles.todayButton} onClick={() => scrollToToday()}>
          <Crosshair size={14} aria-hidden />
          Today
        </button>
        {canEdit && (
          <span className={styles.toolbarHint}>
            Drag bars to reschedule; drag their edges to resize.
          </span>
        )}
      </div>

      {!nothingScheduled && (
        <div className={styles.scroller} ref={scrollerRef}>
          <div className={styles.canvas} style={{ width: LEFT_PANE_WIDTH + totalWidth }}>
            <div className={styles.headerRow}>
              <div className={styles.corner}>Work item</div>
              <TimelineScale
                top={scaleTop}
                bottom={scaleBottom}
                dayWidth={cfg.dayWidth}
                totalWidth={totalWidth}
              />
            </div>

            <div className={styles.body}>
              <TimelineGrid
                days={zoom === 'weeks' ? scaleBottom : null}
                gridLines={scaleTop}
                dayWidth={cfg.dayWidth}
                todayLeft={todayLeft}
              />

              {groups.map((group) => {
                const isCollapsed = collapsed.has(group.id);
                const groupGeometry = group.span ? barGeometry(group.span) : null;
                return (
                  <div key={group.id} role="rowgroup">
                    <div className={cx(styles.row, styles.groupRow)}>
                      <div className={cx(styles.rowLabel, styles.groupLabel)}>
                        <button
                          type="button"
                          className={styles.groupToggle}
                          onClick={() => toggleGroup(group.id)}
                          aria-expanded={!isCollapsed}
                          aria-label={isCollapsed ? 'Expand group' : 'Collapse group'}
                        >
                          {isCollapsed ? <ChevronRight size={15} /> : <ChevronDown size={15} />}
                        </button>
                        {group.epic ? (
                          <>
                            <TaskTypeIcon type="EPIC" />
                            <button
                              type="button"
                              className={styles.rowLabelButton}
                              onClick={() => openTask(group.epic!.id)}
                            >
                              <span className={styles.rowKey}>{group.epic.task_key}</span>
                              <span className={styles.groupTitle}>{group.epic.title}</span>
                            </button>
                          </>
                        ) : (
                          <span className={styles.groupTitle}>No epic</span>
                        )}
                        <span className={styles.groupCount}>{group.items.length}</span>
                      </div>
                      <div className={styles.track} style={{ width: totalWidth }}>
                        {group.epic && group.span && groupGeometry && (
                          <TimelineBar
                            span={group.span}
                            left={groupGeometry.left}
                            width={groupGeometry.width}
                            dayWidth={cfg.dayWidth}
                            color={EPIC_COLOR}
                            label={group.epic.title}
                            variant={group.spanIsOwn ? 'task' : 'summary'}
                            isDone={doneStatusIds.has(group.epic.status_id)}
                            canDrag={canEdit && group.spanIsOwn}
                            onOpen={() => openTask(group.epic!.id)}
                            onCommit={(mode, delta) => commitDrag(group.epic!, mode, delta)}
                          />
                        )}
                      </div>
                    </div>
                    {!isCollapsed && group.items.map((item) => renderTaskRow(item.task, item.span))}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {nothingScheduled && (
        <p className={styles.nothingScheduled}>
          No scheduled work matches the current filters. Add dates below to place items on the
          timeline.
        </p>
      )}

      <UnscheduledList
        tasks={unscheduled}
        memberById={memberById}
        canEdit={canEdit}
        onOpenTask={openTask}
        onSchedule={schedule}
      />
    </div>
  );
};

export default TimelineView;
