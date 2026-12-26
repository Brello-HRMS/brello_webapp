import { Circle } from 'lucide-react';
import { describe, expect, it } from 'vitest';

import { findActiveMenu, targetPath } from '../utils/navigation';

import type { MenuItem } from '../sidebarConfig';

const items: MenuItem[] = [
  { label: 'Dashboard', icon: Circle, area: 'main', path: '/dashboard' },
  {
    label: 'People',
    icon: Circle,
    area: 'main',
    children: [
      { label: 'Directory', path: '/employee/directory', isLocked: true },
      { label: 'Departments', path: '/organisation/department' },
    ],
  },
  {
    label: 'Company setup',
    icon: Circle,
    area: 'settings',
    children: [{ label: 'Company profile', path: '/organisation/profile' }],
  },
];

describe('findActiveMenu', () => {
  it('matches the group by its sub-page, even when groups share a URL area', () => {
    expect(findActiveMenu(items, '/organisation/profile').item?.label).toBe('Company setup');
    const active = findActiveMenu(items, '/organisation/department/42');
    expect([active.item?.label, active.child?.label]).toEqual(['People', 'Departments']);
  });

  it('places detail pages without an entry in the menu of their area', () => {
    const active = findActiveMenu(items, '/employee/profile/42');
    expect(active.item?.label).toBe('People');
    expect(active.child).toBeUndefined();
  });

  it('matches nothing for pages outside the menu', () => {
    expect(findActiveMenu(items, '/profile').item).toBeUndefined();
    expect(findActiveMenu(items, '/').item).toBeUndefined();
  });
});

describe('targetPath', () => {
  it('skips locked sub-pages', () => {
    expect(targetPath(items[1])).toBe('/organisation/department');
    expect(targetPath(items[0])).toBe('/dashboard');
  });
});
