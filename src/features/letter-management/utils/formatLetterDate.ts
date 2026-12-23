import { LETTER_DATE_FORMATS, type LetterDateFormat } from '../types/letterTypes';

const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
const MONTHS_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const isLetterDateFormat = (value: unknown): value is LetterDateFormat =>
  (LETTER_DATE_FORMATS as readonly string[]).includes(value as string);

/** Mirrors formatDate() in brello_server letter-management/shared/utils/formatters.ts. */
export const formatLetterDate = (date: Date, pattern: string): string => {
  const d = date.getDate();
  const dd = String(d).padStart(2, '0');
  const m = date.getMonth();
  const mm = String(m + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  switch (isLetterDateFormat(pattern) ? pattern : 'DD MMM YYYY') {
    case 'DD/MM/YYYY':
      return `${dd}/${mm}/${yyyy}`;
    case 'MMMM D, YYYY':
      return `${MONTHS_LONG[m]} ${d}, ${yyyy}`;
    case 'YYYY-MM-DD':
      return `${yyyy}-${mm}-${dd}`;
    default:
      return `${dd} ${MONTHS_SHORT[m]} ${yyyy}`;
  }
};
