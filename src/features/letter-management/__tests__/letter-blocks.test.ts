import { describe, expect, it } from 'vitest';

import { formatLetterDate } from '../utils/formatLetterDate';
import { groupBlocks, templateBlocks } from '../utils/letterBlocks';

describe('letter blocks', () => {
  it('falls back to paragraphs then bullets when a template has no blocks', () => {
    expect(templateBlocks({ blocks: undefined, paragraphs: ['P'], bullet_list: ['B'] })).toEqual([
      { type: 'paragraph', text: 'P' },
      { type: 'bullet', text: 'B' },
    ]);
  });

  it('keeps stored block order and groups consecutive bullets', () => {
    const blocks = [
      { type: 'bullet' as const, text: 'B1' },
      { type: 'bullet' as const, text: 'B2' },
      { type: 'paragraph' as const, text: 'P' },
      { type: 'bullet' as const, text: 'B3' },
    ];
    expect(templateBlocks({ blocks, paragraphs: [], bullet_list: [] })).toBe(blocks);
    expect(groupBlocks(blocks)).toEqual([
      { kind: 'bullets', items: ['B1', 'B2'], index: 0 },
      { kind: 'paragraph', text: 'P', index: 2 },
      { kind: 'bullets', items: ['B3'], index: 3 },
    ]);
  });
});

describe('formatLetterDate', () => {
  const date = new Date(2026, 0, 5);
  it.each([
    ['DD MMM YYYY', '05 Jan 2026'],
    ['DD/MM/YYYY', '05/01/2026'],
    ['MMMM D, YYYY', 'January 5, 2026'],
    ['YYYY-MM-DD', '2026-01-05'],
    ['nonsense', '05 Jan 2026'],
  ])('%s', (pattern, expected) => {
    expect(formatLetterDate(date, pattern)).toBe(expected);
  });
});
