import { useMemo } from 'react';

import { matchesFilters, type WorkTaskFilters } from '../../utils/taskFilters';

import { mergeSpans, taskSpan, type DaySpan } from './timelineUtils';

import type { WorkTask } from '../../types/workTypes';

export interface TimelineItem {
  task: WorkTask;
  span: DaySpan;
}

export interface TimelineGroup {
  /** Epic id, or NO_EPIC */
  id: string;
  epic: WorkTask | null;
  /** Bar for the group row: the epic's own dates, else its children's extent */
  span: DaySpan | null;
  /** True when the epic has its own dates (its bar can be dragged) */
  spanIsOwn: boolean;
  items: TimelineItem[];
}

export const NO_EPIC = 'no-epic';

const byStart = (a: TimelineItem, b: TimelineItem) =>
  a.span.start.localeCompare(b.span.start) || a.task.task_key.localeCompare(b.task.task_key);

/**
 * Groups scheduled work by epic and collects the items that have no dates.
 * Epics show if they match the filters themselves or have a visible child.
 */
export const useTimelineGroups = (
  topLevelTasks: WorkTask[],
  filters: WorkTaskFilters,
  doneStatusIds: Set<string>,
) =>
  useMemo(() => {
    const planning = topLevelTasks.filter((t) => !t.is_triage);
    const epics = planning.filter((t) => t.task_type === 'EPIC');
    const epicIds = new Set(epics.map((e) => e.id));
    const visible = planning.filter(
      (t) => t.task_type !== 'EPIC' && matchesFilters(t, filters, doneStatusIds),
    );

    const itemsByEpic = new Map<string, TimelineItem[]>();
    const unscheduled: WorkTask[] = [];
    visible.forEach((task) => {
      const span = taskSpan(task);
      if (!span) {
        unscheduled.push(task);
        return;
      }
      const key = task.epic_id && epicIds.has(task.epic_id) ? task.epic_id : NO_EPIC;
      itemsByEpic.set(key, [...(itemsByEpic.get(key) ?? []), { task, span }]);
    });

    const groups: TimelineGroup[] = [];
    epics.forEach((epic) => {
      const items = (itemsByEpic.get(epic.id) ?? []).sort(byStart);
      const ownSpan = taskSpan(epic);
      const epicMatches = matchesFilters(epic, filters, doneStatusIds);
      if (!items.length && !(epicMatches && ownSpan)) return;
      groups.push({
        id: epic.id,
        epic,
        span: ownSpan ?? mergeSpans(items.map((i) => i.span)),
        spanIsOwn: !!ownSpan,
        items,
      });
    });
    groups.sort((a, b) => (a.span?.start ?? '9999').localeCompare(b.span?.start ?? '9999'));

    const loose = (itemsByEpic.get(NO_EPIC) ?? []).sort(byStart);
    if (loose.length) {
      groups.push({ id: NO_EPIC, epic: null, span: null, spanIsOwn: false, items: loose });
    }

    const allSpans = groups.flatMap((g) => [g.span, ...g.items.map((i) => i.span)]);
    return {
      groups,
      unscheduled,
      spans: allSpans.filter((s): s is DaySpan => !!s),
    };
  }, [topLevelTasks, filters, doneStatusIds]);
