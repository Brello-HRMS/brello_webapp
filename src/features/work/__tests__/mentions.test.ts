import { describe, expect, it } from 'vitest';

import { mentionsForDisplay, toEditableText, toStoredBody } from '../utils/mentions';

const ANA = '11111111-1111-4111-8111-111111111111';
const ANA_LIMA = '22222222-2222-4222-8222-222222222222';

describe('comment mentions', () => {
  const picked = new Map([
    ['Ana', ANA],
    ['Ana Lima', ANA_LIMA],
  ]);

  it('turns picked names into tokens, longest name first', () => {
    expect(toStoredBody('Hi @Ana Lima and @Ana.', picked)).toBe(
      `Hi @[Ana Lima](user:${ANA_LIMA}) and @[Ana](user:${ANA}).`,
    );
  });

  it('leaves longer words, emails and unpicked names alone', () => {
    const text = 'not @Anabel, mail ana@Ana.com, or @Bob';
    expect(toStoredBody(text, picked)).toBe(text);
  });

  it('round-trips through the editor', () => {
    const stored = toStoredBody('@Ana Lima ping @Ana', picked);
    const { text, mentions } = toEditableText(stored);
    expect(text).toBe('@Ana Lima ping @Ana');
    expect(toStoredBody(text, mentions)).toBe(stored);
  });

  it('renders tokens as bold names', () => {
    expect(mentionsForDisplay(`hey @[Ana](user:${ANA})`)).toBe('hey **@Ana**');
  });
});
