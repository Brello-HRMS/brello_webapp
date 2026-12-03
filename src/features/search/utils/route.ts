export function normalizeSearchRoute(route: string): string | null {
  const trimmed = route.trim();
  if (!trimmed || !/^\/(?!\/)/.test(trimmed)) {
    return null;
  }
  return trimmed
    .replace(/^\/admin(?=\/)/, '')
    .replace(/^\/organisation\/departments(\/|$)/, '/organisation/department$1')
    .replace(/^\/organisation\/designations(\/|$)/, '/organisation/designation$1')
    .replace(/^\/organisation\/policies(\/|$)/, '/organisation/policy$1');
}
