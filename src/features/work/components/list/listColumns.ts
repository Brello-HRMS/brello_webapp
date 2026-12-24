import type { WorkCustomField } from '../../types/workTypes';

/** Built-in List columns besides the always-shown task title */
export type ListColumnId =
  | 'status'
  | 'assignee'
  | 'priority'
  | 'due'
  | 'start'
  | 'points'
  | 'type'
  | 'sprint'
  | 'epic'
  | 'labels'
  | 'reporter'
  | 'logged'
  | 'created'
  | 'updated';

export interface ListColumnDef {
  /** Built-in id, or "cf:<custom field key>" */
  id: string;
  label: string;
  /** px */
  defaultWidth: number;
  numeric?: boolean;
  /** Only in Sprints mode */
  sprintsOnly?: boolean;
  field?: WorkCustomField;
}

export interface ListColumn {
  def: ListColumnDef;
  width: number;
}

export const MIN_COLUMN_WIDTH = 56;
export const MAX_COLUMN_WIDTH = 600;
/** Checkbox column + minimum title width (px) */
export const CHECK_WIDTH = 36;
export const TITLE_MIN_WIDTH = 288;

const BUILT_INS: ListColumnDef[] = [
  { id: 'status', label: 'Status', defaultWidth: 152 },
  { id: 'assignee', label: 'Assignee', defaultWidth: 176 },
  { id: 'priority', label: 'Priority', defaultWidth: 112 },
  { id: 'due', label: 'Due', defaultWidth: 136 },
  { id: 'start', label: 'Start', defaultWidth: 136 },
  { id: 'points', label: 'Pts', defaultWidth: 56, numeric: true, sprintsOnly: true },
  { id: 'type', label: 'Type', defaultWidth: 120 },
  { id: 'sprint', label: 'Sprint', defaultWidth: 140, sprintsOnly: true },
  { id: 'epic', label: 'Epic', defaultWidth: 160 },
  { id: 'labels', label: 'Labels', defaultWidth: 180 },
  { id: 'reporter', label: 'Reporter', defaultWidth: 168 },
  { id: 'logged', label: 'Time logged', defaultWidth: 104, numeric: true },
  { id: 'created', label: 'Created', defaultWidth: 112 },
  { id: 'updated', label: 'Updated', defaultWidth: 112 },
];

/** What the List showed before columns could be chosen */
export const DEFAULT_COLUMN_IDS = ['status', 'assignee', 'priority', 'due', 'points', 'updated'];

/** Every column this project can show, built-ins first, then custom fields */
export const availableColumns = (
  customFields: WorkCustomField[],
  sprintsEnabled: boolean,
): ListColumnDef[] => [
  ...BUILT_INS.filter((c) => sprintsEnabled || !c.sprintsOnly),
  ...customFields.map((f) => ({
    id: `cf:${f.key}`,
    label: f.label,
    defaultWidth: f.field_type === 'BOOLEAN' ? 96 : 152,
    numeric: f.field_type === 'NUMBER',
    field: f,
  })),
];

const clampWidth = (w: number) =>
  Math.min(MAX_COLUMN_WIDTH, Math.max(MIN_COLUMN_WIDTH, Math.round(w)));

/**
 * The columns to draw, in order. Saved entries for columns that no longer
 * exist (a deleted custom field, points in a simple project) are skipped.
 */
export const resolveColumns = (
  saved: Array<{ key: string; width?: number }> | undefined,
  available: ListColumnDef[],
): ListColumn[] => {
  const byId = new Map(available.map((c) => [c.id, c]));
  const entries: Array<{ key: string; width?: number }> =
    saved ?? DEFAULT_COLUMN_IDS.map((key) => ({ key }));
  const seen = new Set<string>();
  const result: ListColumn[] = [];
  for (const entry of entries) {
    const def = byId.get(entry.key);
    if (!def || seen.has(def.id)) continue;
    seen.add(def.id);
    result.push({ def, width: clampWidth(entry.width ?? def.defaultWidth) });
  }
  return result;
};

/** What gets saved: visible columns in order, width only when changed */
export const serializeColumns = (columns: ListColumn[]) =>
  columns.map((c) =>
    c.width === c.def.defaultWidth ? { key: c.def.id } : { key: c.def.id, width: c.width },
  );

export const gridTemplate = (columns: ListColumn[]) =>
  [
    `${CHECK_WIDTH}px`,
    `minmax(${TITLE_MIN_WIDTH}px, 1fr)`,
    ...columns.map((c) => `${c.width}px`),
  ].join(' ');

export const tableMinWidth = (columns: ListColumn[]) =>
  CHECK_WIDTH + TITLE_MIN_WIDTH + columns.reduce((n, c) => n + c.width, 0);

export const toggleColumn = (columns: ListColumn[], def: ListColumnDef): ListColumn[] =>
  columns.some((c) => c.def.id === def.id)
    ? columns.filter((c) => c.def.id !== def.id)
    : [...columns, { def, width: def.defaultWidth }];

export const moveColumn = (columns: ListColumn[], id: string, delta: -1 | 1): ListColumn[] => {
  const i = columns.findIndex((c) => c.def.id === id);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= columns.length) return columns;
  const next = [...columns];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
};

export const resizeColumn = (columns: ListColumn[], id: string, width: number): ListColumn[] =>
  columns.map((c) => (c.def.id === id ? { ...c, width: clampWidth(width) } : c));
