import { useCallback } from 'react';

import { useWorkPreferences } from '../../hooks/useWorkCustomization';

/** Extra things a board card can show. Title, assignee, due date, priority and flags always show. */
export type CardFieldId = 'key' | 'description' | 'tags' | 'fields' | 'counts' | 'points';

export const CARD_FIELD_OPTIONS: Array<{ id: CardFieldId; label: string; sprintsOnly?: boolean }> =
  [
    { id: 'key', label: 'Task key and type' },
    { id: 'description', label: 'Description preview' },
    { id: 'tags', label: 'Labels and epic' },
    { id: 'fields', label: 'Custom fields' },
    { id: 'counts', label: 'Comments, links and sub-items' },
    { id: 'points', label: 'Story points', sprintsOnly: true },
  ];

/** Until someone picks their own: enough to recognise a task without opening it */
const DEFAULT_FIELDS: CardFieldId[] = ['key', 'tags', 'counts'];

const legacyKey = (projectId: string) => `work.board.cardFields.${projectId}`;

const clean = (value: unknown): CardFieldId[] =>
  Array.isArray(value)
    ? value.filter((v): v is CardFieldId => CARD_FIELD_OPTIONS.some((o) => o.id === v))
    : [];

/** What this browser stored before layouts were saved on the server */
const readLegacy = (projectId: string): CardFieldId[] => {
  try {
    const raw = localStorage.getItem(legacyKey(projectId));
    return raw ? clean(JSON.parse(raw)) : DEFAULT_FIELDS;
  } catch {
    return DEFAULT_FIELDS;
  }
};

/** Card fields the user chose, saved per project on their account. */
export const useCardFields = (projectId: string) => {
  const { prefs, update } = useWorkPreferences(projectId);
  const fields = prefs?.card_fields ? clean(prefs.card_fields) : readLegacy(projectId);

  const setFields = useCallback(
    (next: CardFieldId[]) => {
      update({ card_fields: next });
      localStorage.removeItem(legacyKey(projectId));
    },
    [projectId, update],
  );

  return [fields, setFields] as const;
};
