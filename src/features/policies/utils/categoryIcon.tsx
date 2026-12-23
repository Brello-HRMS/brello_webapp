import React from 'react';
import { Anchor, Calendar, Lock, Users } from 'lucide-react';

import type { CSSProperties } from 'react';

const ICONS: Record<string, React.ComponentType<{ size?: number }>> = {
  calendar: Calendar,
  users: Users,
  people: Users,
  lock: Lock,
  description: Lock,
};

const STYLES: Record<string, CSSProperties> = {
  calendar: { backgroundColor: 'var(--color-success-50)', color: 'var(--color-success-600)' },
  users: { backgroundColor: 'var(--color-warning-50)', color: 'var(--color-warning-600)' },
  people: { backgroundColor: 'var(--color-warning-50)', color: 'var(--color-warning-600)' },
};

const DEFAULT_STYLE: CSSProperties = {
  backgroundColor: 'var(--color-primary-100)',
  color: 'var(--color-primary-600)',
};

/** Icon for a policy category (from the API's `icon` name). */
export const getCategoryIcon = (iconName: string | undefined, size = 20) => {
  const Icon = (iconName && ICONS[iconName]) || Anchor;
  return <Icon size={size} />;
};

/** Background + foreground colours for a policy category icon, using theme tokens. */
export const getCategoryIconStyle = (iconName: string | undefined): CSSProperties =>
  (iconName && STYLES[iconName]) || DEFAULT_STYLE;
