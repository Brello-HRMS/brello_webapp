import { useEffect } from 'react';

import { useBreadcrumbStore } from '../store/breadcrumb.store';

/**
 * Gives an ID in the current URL a readable name in the header breadcrumb,
 * e.g. `/organisation/department/7684dd8b-…` → "Engineering". Call it on the
 * detail page once the entity has loaded; blank labels are ignored.
 */
export const useBreadcrumbLabel = (
  segment: string | null | undefined,
  label: string | null | undefined,
) => {
  const setLabel = useBreadcrumbStore((s) => s.setLabel);
  const text = label?.trim();
  useEffect(() => {
    if (segment && text) setLabel(segment, text);
  }, [segment, text, setLabel]);
};
