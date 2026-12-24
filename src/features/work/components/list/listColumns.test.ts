import { describe, expect, it } from 'vitest';

import {
  availableColumns,
  DEFAULT_COLUMN_IDS,
  gridTemplate,
  moveColumn,
  resizeColumn,
  resolveColumns,
  serializeColumns,
  toggleColumn,
} from './listColumns';

import type { WorkCustomField } from '../../types/workTypes';

const field = { id: 'f1', key: 'team', label: 'Team', field_type: 'SELECT' } as WorkCustomField;

describe('list columns', () => {
  it('shows the old fixed columns until the person picks their own', () => {
    const cols = resolveColumns(undefined, availableColumns([], true));
    expect(cols.map((c) => c.def.id)).toEqual(DEFAULT_COLUMN_IDS);
  });

  it('offers custom fields and hides sprint-only columns in simple projects', () => {
    const simple = availableColumns([field], false).map((c) => c.id);
    expect(simple).toContain('cf:team');
    expect(simple).not.toContain('points');
    expect(simple).not.toContain('sprint');
  });

  it('skips saved columns that no longer exist, duplicates included, and clamps widths', () => {
    const cols = resolveColumns(
      [
        { key: 'cf:gone' },
        { key: 'due', width: 5 },
        { key: 'due' },
        { key: 'cf:team', width: 9999 },
      ],
      availableColumns([field], true),
    );
    expect(cols.map((c) => [c.def.id, c.width])).toEqual([
      ['due', 56],
      ['cf:team', 600],
    ]);
  });

  it('toggles, moves, resizes and saves only changed widths', () => {
    const available = availableColumns([field], true);
    let cols = resolveColumns([{ key: 'status' }, { key: 'due' }], available);
    cols = toggleColumn(cols, available.find((c) => c.id === 'cf:team')!);
    cols = moveColumn(cols, 'cf:team', -1);
    cols = toggleColumn(cols, available.find((c) => c.id === 'status')!);
    cols = resizeColumn(cols, 'due', 200);
    expect(serializeColumns(cols)).toEqual([{ key: 'cf:team' }, { key: 'due', width: 200 }]);
    expect(moveColumn(cols, 'cf:team', -1)).toBe(cols);
    expect(gridTemplate(cols)).toBe('36px minmax(288px, 1fr) 152px 200px');
  });
});
