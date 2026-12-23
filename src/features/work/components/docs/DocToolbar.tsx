import { useEditorState, type Editor } from '@tiptap/react';
import {
  Bold,
  Code2,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListChecks,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  Strikethrough,
  Table2,
  Underline as UnderlineIcon,
  Undo2,
} from 'lucide-react';

import { cx } from '../../utils/cx';

import styles from './Docs.module.scss';

import type { ReactNode } from 'react';

const ToolButton = ({
  label,
  active = false,
  disabled = false,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) => (
  <button
    type="button"
    className={cx(styles.toolButton, active && styles.toolButtonActive)}
    onMouseDown={(e) => e.preventDefault()}
    onClick={onClick}
    disabled={disabled}
    aria-label={label}
    aria-pressed={active}
    title={label}
  >
    {children}
  </button>
);

const BLOCK_STYLES = [
  { value: 'p', label: 'Normal text' },
  { value: 'h1', label: 'Heading 1' },
  { value: 'h2', label: 'Heading 2' },
  { value: 'h3', label: 'Heading 3' },
] as const;

const isMac = typeof navigator !== 'undefined' && /Mac/.test(navigator.platform);
const mod = isMac ? '⌘' : 'Ctrl+';

export const DocToolbar = ({ editor }: { editor: Editor }) => {
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      block: e.isActive('heading', { level: 1 })
        ? 'h1'
        : e.isActive('heading', { level: 2 })
          ? 'h2'
          : e.isActive('heading', { level: 3 })
            ? 'h3'
            : 'p',
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      underline: e.isActive('underline'),
      strike: e.isActive('strike'),
      link: e.isActive('link'),
      bullet: e.isActive('bulletList'),
      ordered: e.isActive('orderedList'),
      task: e.isActive('taskList'),
      quote: e.isActive('blockquote'),
      code: e.isActive('codeBlock'),
      table: e.isActive('table'),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });

  const chain = () => editor.chain().focus();

  function setBlock(value: string) {
    if (value === 'p') chain().setParagraph().run();
    else
      chain()
        .toggleHeading({ level: Number(value[1]) as 1 | 2 | 3 })
        .run();
  }

  function editLink() {
    const previous = (editor.getAttributes('link').href as string | undefined) ?? '';
    const url = window.prompt('Link address', previous || 'https://');
    if (url === null) return;
    if (!url.trim() || url.trim() === 'https://') {
      chain().extendMarkRange('link').unsetLink().run();
      return;
    }
    chain().extendMarkRange('link').setLink({ href: url.trim() }).run();
  }

  function addImage() {
    const url = window.prompt('Image address (https://…)');
    if (url?.trim()) chain().setImage({ src: url.trim() }).run();
  }

  return (
    <div className={styles.toolbar} role="toolbar" aria-label="Formatting">
      <ToolButton
        label={`Undo (${mod}Z)`}
        disabled={!state.canUndo}
        onClick={() => chain().undo().run()}
      >
        <Undo2 size={16} />
      </ToolButton>
      <ToolButton
        label={`Redo (${mod}Shift+Z)`}
        disabled={!state.canRedo}
        onClick={() => chain().redo().run()}
      >
        <Redo2 size={16} />
      </ToolButton>
      <span className={styles.toolDivider} aria-hidden />

      <select
        className={styles.styleSelect}
        value={state.block}
        onChange={(e) => setBlock(e.target.value)}
        aria-label="Text style"
      >
        {BLOCK_STYLES.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>
      <span className={styles.toolDivider} aria-hidden />

      <ToolButton
        label={`Bold (${mod}B)`}
        active={state.bold}
        onClick={() => chain().toggleBold().run()}
      >
        <Bold size={16} />
      </ToolButton>
      <ToolButton
        label={`Italic (${mod}I)`}
        active={state.italic}
        onClick={() => chain().toggleItalic().run()}
      >
        <Italic size={16} />
      </ToolButton>
      <ToolButton
        label={`Underline (${mod}U)`}
        active={state.underline}
        onClick={() => chain().toggleUnderline().run()}
      >
        <UnderlineIcon size={16} />
      </ToolButton>
      <ToolButton
        label="Strikethrough"
        active={state.strike}
        onClick={() => chain().toggleStrike().run()}
      >
        <Strikethrough size={16} />
      </ToolButton>
      <ToolButton label="Link" active={state.link} onClick={editLink}>
        <Link2 size={16} />
      </ToolButton>
      <span className={styles.toolDivider} aria-hidden />

      <ToolButton
        label="Bulleted list"
        active={state.bullet}
        onClick={() => chain().toggleBulletList().run()}
      >
        <List size={16} />
      </ToolButton>
      <ToolButton
        label="Numbered list"
        active={state.ordered}
        onClick={() => chain().toggleOrderedList().run()}
      >
        <ListOrdered size={16} />
      </ToolButton>
      <ToolButton
        label="Checklist"
        active={state.task}
        onClick={() => chain().toggleTaskList().run()}
      >
        <ListChecks size={16} />
      </ToolButton>
      <span className={styles.toolDivider} aria-hidden />

      <ToolButton
        label="Quote"
        active={state.quote}
        onClick={() => chain().toggleBlockquote().run()}
      >
        <Quote size={16} />
      </ToolButton>
      <ToolButton
        label="Code block"
        active={state.code}
        onClick={() => chain().toggleCodeBlock().run()}
      >
        <Code2 size={16} />
      </ToolButton>
      <ToolButton label="Divider" onClick={() => chain().setHorizontalRule().run()}>
        <Minus size={16} />
      </ToolButton>
      <ToolButton
        label="Insert table"
        active={state.table}
        onClick={() => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
      >
        <Table2 size={16} />
      </ToolButton>
      <ToolButton label="Insert image from a link" onClick={addImage}>
        <ImagePlus size={16} />
      </ToolButton>

      {state.table && (
        <span className={styles.tableTools}>
          <button type="button" onClick={() => chain().addRowAfter().run()}>
            + Row
          </button>
          <button type="button" onClick={() => chain().addColumnAfter().run()}>
            + Column
          </button>
          <button type="button" onClick={() => chain().deleteRow().run()}>
            − Row
          </button>
          <button type="button" onClick={() => chain().deleteColumn().run()}>
            − Column
          </button>
          <button
            type="button"
            className={styles.tableToolDanger}
            onClick={() => chain().deleteTable().run()}
          >
            Delete table
          </button>
        </span>
      )}
    </div>
  );
};
