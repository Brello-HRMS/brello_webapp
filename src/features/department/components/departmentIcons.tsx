import { Banknote, Code, FileText, Gamepad2, Headphones, Layers, Tv, Users } from 'lucide-react';

import type { ReactNode } from 'react';

/** Icon ids stored on a department, in the order the picker shows them. */
export const DEPARTMENT_ICON_IDS = [
  'users',
  'code',
  'tv',
  'gamepad',
  'headphones',
  'layers',
  'file',
  'banknote',
] as const;

/** Used when a department is created without picking an icon. */
export const DEFAULT_DEPARTMENT_ICON = 'users';

const ICONS: Record<string, (size: number) => ReactNode> = {
  users: (size) => <Users size={size} />,
  code: (size) => <Code size={size} />,
  tv: (size) => <Tv size={size} />,
  gamepad: (size) => <Gamepad2 size={size} />,
  headphones: (size) => <Headphones size={size} />,
  layers: (size) => <Layers size={size} />,
  file: (size) => <FileText size={size} />,
  banknote: (size) => <Banknote size={size} />,
};

/** The stored icon id rendered as a lucide icon; unknown or empty ids fall back to the default. */
export const DepartmentIcon = ({ icon, size = 20 }: { icon?: string | null; size?: number }) =>
  (ICONS[icon ?? ''] ?? ICONS[DEFAULT_DEPARTMENT_ICON])(size);
