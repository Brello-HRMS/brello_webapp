const KEY = 'work.recentProjects';
const MAX = 8;

/** Project ids this person opened last on this device, newest first */
export const readRecentProjects = (): string[] => {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
};

export const rememberProject = (projectId: string) => {
  try {
    const next = [projectId, ...readRecentProjects().filter((id) => id !== projectId)];
    localStorage.setItem(KEY, JSON.stringify(next.slice(0, MAX)));
  } catch {
    // Private mode: the bar simply falls back to the project order
  }
};

/**
 * Projects shown as pills in the menu bar: the open one, then recent ones, then
 * the rest. Returned in project order so pills never swap places on a click.
 */
export const pickBarProjects = <T extends { id: string }>(
  projects: T[],
  recentIds: string[],
  activeId: string | null,
  limit: number,
): T[] => {
  const ranked = [...(activeId ? [activeId] : []), ...recentIds, ...projects.map((p) => p.id)];
  const known = new Set(projects.map((p) => p.id));
  const chosen = new Set([...new Set(ranked)].filter((id) => known.has(id)).slice(0, limit));
  return projects.filter((p) => chosen.has(p.id));
};
