import React, { lazy, Suspense } from 'react';

import type { ComponentProps } from 'react';
import type { LateClockInModal as LateClockInModalType } from './LateClockInModal';

// The modal shows a map, so it pulls in leaflet (about 45 KB gzipped). Load it
// only when someone actually clocks in late, not with the dashboard.
const LateClockInModal = lazy(() =>
  import('./LateClockInModal').then((m) => ({ default: m.LateClockInModal })),
);

export const LazyLateClockInModal: React.FC<ComponentProps<typeof LateClockInModalType>> = (
  props,
) => (
  <Suspense fallback={null}>
    <LateClockInModal {...props} />
  </Suspense>
);
