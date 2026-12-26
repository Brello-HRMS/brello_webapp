import type { MenuItem, SubMenuItem } from '../sidebarConfig';

const isWithin = (pathname: string, path: string) =>
  pathname === path || pathname.startsWith(`${path}/`);

const firstSegment = (path: string) => path.split('/')[1] ?? '';

/** Where a menu item leads: its own page, or the first sub-page that is open */
export const targetPath = (item: MenuItem): string | undefined =>
  item.path ?? item.children?.find((child) => !child.isLocked)?.path;

export interface ActiveMenu {
  item?: MenuItem;
  child?: SubMenuItem;
}

/**
 * The menu entry the current page belongs to. The most specific path wins;
 * detail pages without an entry of their own (/employee/profile/:id) belong to
 * the first menu that has a page in the same area of the app (/employee/…).
 */
export const findActiveMenu = (items: MenuItem[], pathname: string): ActiveMenu => {
  let best: ActiveMenu = {};
  let bestLength = 0;
  for (const item of items) {
    const entries = item.children?.length
      ? item.children.map((child) => ({ path: child.path, child }))
      : [{ path: item.path, child: undefined }];
    for (const { path, child } of entries) {
      if (path && isWithin(pathname, path) && path.length > bestLength) {
        best = { item, child };
        bestLength = path.length;
      }
    }
  }
  if (best.item) return best;

  const segment = firstSegment(pathname);
  if (!segment) return {};
  return {
    item: items.find((item) =>
      [item.path, ...(item.children ?? []).map((c) => c.path)].some(
        (path) => path && firstSegment(path) === segment,
      ),
    ),
  };
};
