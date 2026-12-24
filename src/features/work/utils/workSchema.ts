import {
  AlertTriangle,
  BookOpen,
  Bug,
  CheckSquare,
  ChevronDown,
  ChevronsDown,
  ChevronsUp,
  ChevronUp,
  Circle,
  CircleDot,
  CornerDownRight,
  Equal,
  FileText,
  Flag,
  Flame,
  Layers,
  Lightbulb,
  Rocket,
  Shield,
  Sparkles,
  Star,
  Target,
  Wrench,
  Zap,
  type LucideIcon,
} from 'lucide-react';

import type {
  WorkPriorityDef,
  WorkProject,
  WorkProjectTab,
  WorkTabSettings,
  WorkTypeDef,
} from '../types/workTypes';

/** Icons offered for task types (names match the server's TYPE_ICONS) */
export const TYPE_ICONS: Record<string, LucideIcon> = {
  'check-square': CheckSquare,
  'book-open': BookOpen,
  bug: Bug,
  zap: Zap,
  'corner-down-right': CornerDownRight,
  star: Star,
  flag: Flag,
  wrench: Wrench,
  lightbulb: Lightbulb,
  shield: Shield,
  rocket: Rocket,
  'file-text': FileText,
  target: Target,
  sparkles: Sparkles,
  layers: Layers,
  'circle-dot': CircleDot,
};

/** Icons offered for priorities (names match the server's PRIORITY_ICONS) */
export const PRIORITY_ICONS: Record<string, LucideIcon> = {
  'chevrons-up': ChevronsUp,
  'chevron-up': ChevronUp,
  equal: Equal,
  'chevron-down': ChevronDown,
  'chevrons-down': ChevronsDown,
  flame: Flame,
  'alert-triangle': AlertTriangle,
  circle: Circle,
};

/** Built in: epics group work, sub-items hang under a parent */
export const SYSTEM_TYPE_KEYS = ['EPIC', 'SUB_ITEM'];

export const DEFAULT_TASK_TYPES: WorkTypeDef[] = [
  { key: 'TASK', label: 'Task', color: '#2563eb', icon: 'check-square' },
  { key: 'STORY', label: 'Story', color: '#16a34a', icon: 'book-open' },
  { key: 'BUG', label: 'Bug', color: '#dc2626', icon: 'bug' },
  { key: 'EPIC', label: 'Epic', color: '#7c3aed', icon: 'zap' },
  { key: 'SUB_ITEM', label: 'Sub-item', color: '#64748b', icon: 'corner-down-right' },
];

export const DEFAULT_PRIORITIES: WorkPriorityDef[] = [
  { key: 'URGENT', label: 'Urgent', color: '#dc2626', icon: 'chevrons-up' },
  { key: 'HIGH', label: 'High', color: '#ea580c', icon: 'chevron-up' },
  { key: 'MEDIUM', label: 'Medium', color: '#ca8a04', icon: 'equal', is_default: true },
  { key: 'LOW', label: 'Low', color: '#2563eb', icon: 'chevron-down' },
];

export const ALL_TABS: WorkProjectTab[] = [
  'board',
  'list',
  'backlog',
  'timeline',
  'workload',
  'docs',
  'reports',
];

export const DEFAULT_TAB_SETTINGS: WorkTabSettings = {
  hidden: [],
  order: ALL_TABS,
  default_tab: 'board',
};

export interface TypeMeta {
  key: string;
  label: string;
  color: string;
  bg: string;
  icon: LucideIcon;
  archived: boolean;
}

export interface PriorityMeta {
  key: string;
  label: string;
  color: string;
  bg: string;
  icon: LucideIcon;
  /** 0 = highest */
  rank: number;
}

export interface WorkSchema {
  types: WorkTypeDef[];
  priorities: WorkPriorityDef[];
  typeMeta: (key: string) => TypeMeta;
  priorityMeta: (key: string) => PriorityMeta;
  /** Types offered for new top-level work: not archived, not Sub-item */
  creatableTypes: string[];
  /** Priority keys, highest first */
  priorityOrder: string[];
  defaultType: string;
  defaultPriority: string;
}

/** "SOME_KEY" → "Some key", for values whose definition is gone */
const prettyKey = (key: string) => key.charAt(0) + key.slice(1).toLowerCase().replace(/_/g, ' ');

/** A pale tint of a colour, for badge backgrounds */
export const tint = (color: string) => `${color}1f`;

export const buildWorkSchema = (
  project?: Pick<WorkProject, 'task_types' | 'priorities'> | null,
): WorkSchema => {
  const types = project?.task_types?.length ? project.task_types : DEFAULT_TASK_TYPES;
  const priorities = project?.priorities?.length ? project.priorities : DEFAULT_PRIORITIES;
  const typeByKey = new Map(types.map((t) => [t.key, t]));
  const priorityByKey = new Map(priorities.map((p, rank) => [p.key, { def: p, rank }]));

  const typeMeta = (key: string): TypeMeta => {
    const def = typeByKey.get(key) ?? DEFAULT_TASK_TYPES.find((t) => t.key === key);
    return {
      key,
      label: def?.label ?? prettyKey(key),
      color: def?.color ?? '#64748b',
      bg: tint(def?.color ?? '#64748b'),
      icon: TYPE_ICONS[def?.icon ?? ''] ?? CircleDot,
      archived: !!def?.archived,
    };
  };

  const priorityMeta = (key: string): PriorityMeta => {
    const found = priorityByKey.get(key);
    const def = found?.def;
    return {
      key,
      label: def?.label ?? prettyKey(key),
      color: def?.color ?? '#64748b',
      bg: tint(def?.color ?? '#64748b'),
      icon: PRIORITY_ICONS[def?.icon ?? ''] ?? Circle,
      // Unknown values sort last
      rank: found?.rank ?? priorities.length,
    };
  };

  const creatableTypes = types.filter((t) => !t.archived && t.key !== 'SUB_ITEM').map((t) => t.key);
  const usable = creatableTypes.filter((k) => k !== 'EPIC');

  return {
    types,
    priorities,
    typeMeta,
    priorityMeta,
    creatableTypes,
    priorityOrder: priorities.map((p) => p.key),
    defaultType: usable.includes('TASK') ? 'TASK' : (usable[0] ?? 'EPIC'),
    defaultPriority:
      priorities.find((p) => p.is_default)?.key ??
      priorities[Math.floor(priorities.length / 2)].key,
  };
};

/** Tabs in display order, without hidden ones (and Backlog only with sprints) */
export const visibleTabs = (
  settings: WorkTabSettings | null | undefined,
  sprintsEnabled: boolean,
): WorkProjectTab[] => {
  const s = settings ?? DEFAULT_TAB_SETTINGS;
  const order = [...s.order.filter((t) => ALL_TABS.includes(t))];
  for (const t of ALL_TABS) if (!order.includes(t)) order.push(t);
  return order.filter((t) => !s.hidden.includes(t) && (sprintsEnabled || t !== 'backlog'));
};

/** Where opening the project lands: personal choice, then project default */
export const landingTab = (
  settings: WorkTabSettings | null | undefined,
  personal: string | undefined,
  sprintsEnabled: boolean,
): WorkProjectTab => {
  const tabs = visibleTabs(settings, sprintsEnabled);
  const wanted = [personal, settings?.default_tab];
  for (const w of wanted) {
    if (w && tabs.includes(w as WorkProjectTab)) return w as WorkProjectTab;
  }
  return tabs[0] ?? 'board';
};
