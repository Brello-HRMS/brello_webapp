import type { LucideIcon } from 'lucide-react';

export type SubMenuItem = {
  label: string;
  path: string;
  actions?: string[];
  isLocked?: boolean;
};

export type MenuItem = {
  label: string;
  icon: LucideIcon;
  path?: string;
  actions?: string[];
  children?: SubMenuItem[];
  isLocked?: boolean;
};
