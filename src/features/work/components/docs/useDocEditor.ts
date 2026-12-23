import { useEffect } from 'react';
import { useEditor, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import { TableKit } from '@tiptap/extension-table';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { CharacterCount, Placeholder } from '@tiptap/extensions';
import { Markdown } from '@tiptap/markdown';

import styles from './Docs.module.scss';

export interface DocHeading {
  level: number;
  text: string;
  /** Position among all h1–h3 elements in the editor, for scrolling to it */
  index: number;
}

export interface DocStats {
  words: number;
  headings: DocHeading[];
}

interface DocEditorOptions {
  /** Markdown the page starts with. Changing it later does not reset the editor. */
  initialValue: string;
  editable: boolean;
  placeholder?: string;
  /** Called after each change the user makes; read the text with editor.getMarkdown() */
  onChange?: () => void;
  onReady?: (editor: Editor) => void;
  onStats?: (stats: DocStats) => void;
}

/** Editor extensions, shared with tests so they check the same Markdown handling */
export const docExtensions = ({
  editable = true,
  placeholder = '',
}: { editable?: boolean; placeholder?: string } = {}) => [
  StarterKit.configure({
    heading: { levels: [1, 2, 3] },
    link: { openOnClick: !editable, autolink: true, defaultProtocol: 'https' },
  }),
  Image,
  TableKit.configure({ table: { resizable: false } }),
  TaskList,
  TaskItem.configure({ nested: true }),
  Placeholder.configure({ placeholder }),
  CharacterCount,
  Markdown,
];

const readStats = (editor: Editor): DocStats => {
  const headings: DocHeading[] = [];
  let index = 0;
  editor.state.doc.descendants((node) => {
    if (node.type.name === 'heading') {
      const text = node.textContent.trim();
      if (text) headings.push({ level: node.attrs.level as number, text, index });
      index += 1;
      return false;
    }
    return true;
  });
  return { words: editor.storage.characterCount.words(), headings };
};

/**
 * Rich-text page editor (Google Docs style) that reads and writes Markdown.
 * Render <DocToolbar editor={editor} /> and <EditorContent editor={editor} /> where they fit.
 */
export const useDocEditor = ({
  initialValue,
  editable,
  placeholder = 'Start writing, or type # for a heading, - for a list, [] for a checklist…',
  onChange,
  onReady,
  onStats,
}: DocEditorOptions) => {
  const editor = useEditor({
    extensions: docExtensions({ editable, placeholder }),
    content: initialValue,
    contentType: 'markdown',
    editable,
    shouldRerenderOnTransaction: false,
    editorProps: { attributes: { class: styles.prose, 'aria-label': 'Page content' } },
    onCreate: ({ editor: e }) => {
      onReady?.(e);
      onStats?.(readStats(e));
    },
    onUpdate: ({ editor: e }) => {
      onChange?.();
      onStats?.(readStats(e));
    },
  });

  useEffect(() => {
    editor.setEditable(editable);
  }, [editor, editable]);

  return editor;
};
