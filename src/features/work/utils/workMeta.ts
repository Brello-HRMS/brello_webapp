import {
  BookOpen,
  Bug,
  CheckSquare,
  ChevronDown,
  ChevronsUp,
  ChevronUp,
  CornerDownRight,
  Equal,
  Zap,
  type LucideIcon,
} from 'lucide-react';

import type {
  WorkFieldType,
  WorkHealthStatus,
  WorkLinkType,
  WorkStatusCategory,
  WorkTaskPriority,
  WorkTaskType,
} from '../types/workTypes';

interface ColoredMeta {
  label: string;
  color: string;
  bg: string;
}

interface IconMeta extends ColoredMeta {
  icon: LucideIcon;
}

export const TASK_TYPE_META: Record<WorkTaskType, IconMeta> = {
  EPIC: { label: 'Epic', icon: Zap, color: '#7c3aed', bg: '#f3e8ff' },
  STORY: { label: 'Story', icon: BookOpen, color: '#16a34a', bg: '#dcfce7' },
  TASK: { label: 'Task', icon: CheckSquare, color: '#2563eb', bg: '#dbeafe' },
  BUG: { label: 'Bug', icon: Bug, color: '#dc2626', bg: '#fee2e2' },
  SUB_ITEM: { label: 'Sub-item', icon: CornerDownRight, color: '#64748b', bg: '#f1f5f9' },
};

/** Types a user can pick when creating a top-level item */
export const CREATABLE_TASK_TYPES: WorkTaskType[] = ['TASK', 'STORY', 'BUG', 'EPIC'];

export const PRIORITY_META: Record<WorkTaskPriority, IconMeta & { rank: number }> = {
  URGENT: {
    label: 'Urgent',
    icon: ChevronsUp,
    color: '#dc2626',
    bg: '#fee2e2',
    rank: 0,
  },
  HIGH: { label: 'High', icon: ChevronUp, color: '#ea580c', bg: '#ffedd5', rank: 1 },
  MEDIUM: { label: 'Medium', icon: Equal, color: '#ca8a04', bg: '#fef9c3', rank: 2 },
  LOW: { label: 'Low', icon: ChevronDown, color: '#2563eb', bg: '#dbeafe', rank: 3 },
};

export const PRIORITY_ORDER: WorkTaskPriority[] = ['URGENT', 'HIGH', 'MEDIUM', 'LOW'];

export const HEALTH_META: Record<WorkHealthStatus, ColoredMeta> = {
  ON_TRACK: { label: 'On track', color: '#067647', bg: '#ecfdf3' },
  AT_RISK: { label: 'At risk', color: '#b54708', bg: '#fffaeb' },
  OFF_TRACK: { label: 'Off track', color: '#b42318', bg: '#fef3f2' },
};

export const STATUS_CATEGORY_META: Record<WorkStatusCategory, { label: string; hint: string }> = {
  TODO: { label: 'To do', hint: 'Work that has not started' },
  IN_PROGRESS: { label: 'In progress', hint: 'Work that is actively moving' },
  BLOCKED: { label: 'Blocked', hint: 'Work that cannot move right now' },
  DONE: { label: 'Done', hint: 'Finished work — counts toward completion and velocity' },
};

export const LINK_TYPE_META: Record<WorkLinkType, { label: string; inverse: string }> = {
  BLOCKS: { label: 'blocks', inverse: 'is blocked by' },
  IS_BLOCKED_BY: { label: 'is blocked by', inverse: 'blocks' },
  RELATES_TO: { label: 'relates to', inverse: 'relates to' },
  DUPLICATES: { label: 'duplicates', inverse: 'is duplicated by' },
};

export const FIELD_TYPE_META: Record<WorkFieldType, { label: string }> = {
  TEXT: { label: 'Text' },
  NUMBER: { label: 'Number' },
  SELECT: { label: 'Single select' },
  MULTI_SELECT: { label: 'Multi select' },
  DATE: { label: 'Date' },
  BOOLEAN: { label: 'Checkbox' },
  URL: { label: 'Link' },
};

/** Palette offered for projects, statuses and select options */
export const WORK_COLOR_SWATCHES = [
  '#6d28d9',
  '#2563eb',
  '#0891b2',
  '#059669',
  '#65a30d',
  '#ca8a04',
  '#ea580c',
  '#dc2626',
  '#db2777',
  '#64748b',
];

/** Deterministic avatar color from a user id */
const AVATAR_COLORS = ['#6d28d9', '#2563eb', '#0891b2', '#059669', '#ca8a04', '#ea580c', '#db2777'];
export const avatarColorFor = (seed: string): string => {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
};

export const initialsFor = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};
