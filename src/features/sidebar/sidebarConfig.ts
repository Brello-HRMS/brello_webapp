import type { LucideIcon } from 'lucide-react';

export type SubMenuItem = {
  label: string;
  path: string;
  isLocked?: boolean;
};

export type MenuItem = {
  label: string;
  icon: LucideIcon;
  /** 'main' sits in the menu bar, 'settings' in the settings panel */
  area: 'main' | 'settings';
  path?: string;
  children?: SubMenuItem[];
  isLocked?: boolean;
};
