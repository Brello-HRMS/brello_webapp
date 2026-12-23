/**
 * A short code suggested from a name: initials for several words
 * ("Human Resources" → "HR"), the first three letters for one ("Finance" → "FIN").
 */
export const generateCode = (name: string, maxLength = 20): string => {
  const words = name
    .trim()
    .replace(/[^A-Za-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return '';
  const code = words.length === 1 ? words[0].slice(0, 3) : words.map((w) => w.charAt(0)).join('');
  return code.toUpperCase().slice(0, maxLength);
};
