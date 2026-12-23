import { create } from 'zustand';

interface BreadcrumbState {
  /** Readable names for ID segments in the URL, keyed by the segment itself */
  labels: Record<string, string>;
  setLabel: (segment: string, label: string) => void;
}

export const useBreadcrumbStore = create<BreadcrumbState>((set) => ({
  labels: {},
  setLabel: (segment, label) =>
    set((state) =>
      state.labels[segment] === label ? state : { labels: { ...state.labels, [segment]: label } },
    ),
}));
