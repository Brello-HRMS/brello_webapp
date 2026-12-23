/** 2.5 → "2.5 days", 1 → "1 day" — never truncate half days. */
export const formatDays = (days: number): string => {
  const value = Number.isInteger(days) ? String(days) : String(Math.round(days * 100) / 100);
  return `${value} ${days === 1 ? 'day' : 'days'}`;
};
