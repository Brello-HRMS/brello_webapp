/** Categorical slot 1 from the validated reference palette (light mode) */
export const SERIES_1 = '#257de0';
/** Reference line (ideal burndown) — recessive gray, not a series hue */
export const REFERENCE_INK = '#98a2b3';
export const GRID_INK = '#eaecf0';
export const AXIS_TEXT = '#667085';

/** Rounds a max value up to a clean axis ceiling and returns ~4 evenly spaced ticks */
export const niceTicks = (max: number, targetCount = 4): number[] => {
  if (max <= 0) return [0, 1];
  const rough = max / targetCount;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((m) => m * magnitude).find((s) => s >= rough) ?? rough;
  const top = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(Math.round(v * 100) / 100);
  return ticks;
};

export const formatNumber = (n: number): string => n.toLocaleString('en-IN');
