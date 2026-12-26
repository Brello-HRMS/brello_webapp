import { beforeEach, describe, expect, it } from 'vitest';

import { pickBarProjects, readRecentProjects, rememberProject } from './recentProjects';

const projects = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id }));
const ids = (list: { id: string }[]) => list.map((p) => p.id);

describe('recent projects', () => {
  beforeEach(() => localStorage.clear());

  it('keeps the newest first without repeats', () => {
    rememberProject('a');
    rememberProject('b');
    rememberProject('a');
    expect(readRecentProjects()).toEqual(['a', 'b']);
  });

  it('survives broken storage', () => {
    localStorage.setItem('work.recentProjects', '{oops');
    expect(readRecentProjects()).toEqual([]);
  });

  it('always includes the open project and keeps the project order', () => {
    expect(ids(pickBarProjects(projects, ['c', 'b'], 'e', 3))).toEqual(['b', 'c', 'e']);
  });

  it('skips deleted projects and fills up from the list', () => {
    expect(ids(pickBarProjects(projects, ['gone', 'd'], null, 3))).toEqual(['a', 'b', 'd']);
  });
});
