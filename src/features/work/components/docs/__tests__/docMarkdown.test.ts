// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { Editor } from '@tiptap/core';

import { docExtensions } from '../useDocEditor';

let editor: Editor | null = null;

const load = (markdown: string) => {
  editor = new Editor({ extensions: docExtensions(), content: markdown, contentType: 'markdown' });
  return editor;
};

afterEach(() => {
  editor?.destroy();
  editor = null;
});

describe('doc editor markdown', () => {
  it('keeps headings, emphasis, links and lists when a page is opened and saved', () => {
    const md = [
      '# Release plan',
      '',
      'Ship **v2** with _care_ and see [the spec](https://example.com/spec).',
      '',
      '- first',
      '- second',
      '',
      '1. one',
      '2. two',
      '',
      '> a quote',
    ].join('\n');
    const out = load(md).getMarkdown();
    expect(out).toContain('# Release plan');
    expect(out).toContain('**v2**');
    expect(out).toMatch(/[_*]care[_*]/);
    expect(out).toContain('[the spec](https://example.com/spec)');
    expect(out).toMatch(/- first\n- second/);
    expect(out).toMatch(/1\. one\n2\. two/);
    expect(out).toContain('> a quote');
  });

  it('round-trips checklists, tables and code blocks', () => {
    const md = [
      '- [ ] write docs',
      '- [x] ship',
      '',
      '| Name | Owner |',
      '| --- | --- |',
      '| API | Sam |',
      '',
      '```ts',
      'const a = 1;',
      '```',
    ].join('\n');
    const first = load(md).getMarkdown();
    expect(first).toMatch(/- \[ \] write docs/);
    expect(first).toMatch(/- \[x\] ship/);
    expect(first).toMatch(/\|\s*Name\s*\|\s*Owner\s*\|/);
    expect(first).toContain('const a = 1;');

    // Saving again does not keep changing the text
    editor?.destroy();
    expect(load(first).getMarkdown()).toBe(first);
  });

  it('reads plain text pages written before the editor change', () => {
    expect(load('sdafdsaf').getMarkdown().trim()).toBe('sdafdsaf');
    expect(load('').getMarkdown().trim()).toBe('');
  });
});
