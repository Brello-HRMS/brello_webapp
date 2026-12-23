import { describe, expect, it } from 'vitest';

import { buildDocTree, moveForDrop, subtreeIds, zoneFromPointer } from '../docTreeUtils';

import type { WorkSpacePage } from '../../../types/workTypes';

const page = (id: string, parent: string | null, position: number, title = id): WorkSpacePage => ({
  id,
  project_id: 'p-1',
  parent_page_id: parent,
  title,
  content: '',
  author_id: 'u-1',
  is_verified: false,
  position,
  created_at: '',
  updated_at: '',
});

// A(1) > [A1(1), A2(2) > [A2a(1)]], B(2), C(3)
const pages = [
  page('A', null, 1),
  page('A1', 'A', 1),
  page('A2', 'A', 2),
  page('A2a', 'A2', 1),
  page('B', null, 2),
  page('C', null, 3),
];

describe('doc tree moves', () => {
  it('orders pages by position, not by title', () => {
    const tree = buildDocTree([page('z', null, 1, 'Zebra'), page('a', null, 2, 'Apple')]);
    expect(tree.map((n) => n.page.title)).toEqual(['Zebra', 'Apple']);
  });

  it('splits a row into before, inside and after by pointer height', () => {
    expect(zoneFromPointer(102, 100, 32)).toBe('before');
    expect(zoneFromPointer(116, 100, 32)).toBe('inside');
    expect(zoneFromPointer(130, 100, 32)).toBe('after');
  });

  it('drops between two siblings', () => {
    expect(moveForDrop(pages, 'C', 'B', 'before')).toEqual({ parent_page_id: null, position: 1.5 });
    expect(moveForDrop(pages, 'A', 'B', 'after')).toEqual({ parent_page_id: null, position: 2.5 });
  });

  it('drops at the ends of a list', () => {
    expect(moveForDrop(pages, 'C', 'A', 'before')).toEqual({ parent_page_id: null, position: 0 });
    expect(moveForDrop(pages, 'A1', 'C', 'after')).toEqual({ parent_page_id: null, position: 4 });
  });

  it('nests a page at the end of the target, from any depth', () => {
    expect(moveForDrop(pages, 'C', 'A', 'inside')).toEqual({ parent_page_id: 'A', position: 3 });
    expect(moveForDrop(pages, 'A2a', 'B', 'inside')).toEqual({ parent_page_id: 'B', position: 1 });
    expect(moveForDrop(pages, 'B', 'A2a', 'before')).toEqual({ parent_page_id: 'A2', position: 0 });
  });

  it('moves a nested page to the top level when dropped below the tree', () => {
    expect(moveForDrop(pages, 'A2a', null, 'after')).toEqual({ parent_page_id: null, position: 4 });
  });

  it('refuses to drop a page into itself or its own sub-pages', () => {
    expect([...subtreeIds(pages, 'A')].sort()).toEqual(['A', 'A1', 'A2', 'A2a']);
    expect(moveForDrop(pages, 'A', 'A', 'inside')).toBeNull();
    expect(moveForDrop(pages, 'A', 'A2a', 'after')).toBeNull();
  });
});
