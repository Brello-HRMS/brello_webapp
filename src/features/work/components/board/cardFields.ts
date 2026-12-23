import { useCallback, useState } from 'react';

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

const storageKey = (projectId: string) => `work.board.cardFields.${projectId}`;

const read = (projectId: string): CardFieldId[] => {
  try {
    const raw = localStorage.getItem(storageKey(projectId));
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((v): v is CardFieldId => CARD_FIELD_OPTIONS.some((o) => o.id === v))
      : [];
  } catch {
    return [];
  }
};

/** Card fields the user opted into, remembered per project in this browser. */
export const useCardFields = (projectId: string) => {
  const [state, setState] = useState(() => ({ projectId, fields: read(projectId) }));
  // Re-read when switching projects without remounting
  const fields = state.projectId === projectId ? state.fields : read(projectId);

  const setFields = useCallback(
    (next: CardFieldId[]) => {
      localStorage.setItem(storageKey(projectId), JSON.stringify(next));
      setState({ projectId, fields: next });
    },
    [projectId],
  );

  return [fields, setFields] as const;
};
