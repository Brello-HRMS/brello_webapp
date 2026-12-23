import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { useBreadcrumbLabel } from '../hooks/useBreadcrumbLabel';

import { useBreadcrumbStore } from './breadcrumb.store';

describe('breadcrumb labels', () => {
  beforeEach(() => useBreadcrumbStore.setState({ labels: {} }));

  it('names an ID segment once the page has a label', () => {
    const { rerender } = renderHook(({ label }) => useBreadcrumbLabel('abc-123', label), {
      initialProps: { label: undefined as string | undefined },
    });
    expect(useBreadcrumbStore.getState().labels).toEqual({});

    rerender({ label: '  Engineering ' });
    expect(useBreadcrumbStore.getState().labels).toEqual({ 'abc-123': 'Engineering' });
  });

  it('ignores blank labels and missing segments', () => {
    renderHook(() => useBreadcrumbLabel(undefined, 'Name'));
    renderHook(() => useBreadcrumbLabel('id-1', '   '));
    expect(useBreadcrumbStore.getState().labels).toEqual({});
  });
});
