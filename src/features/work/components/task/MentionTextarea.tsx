import { useId, useMemo, useRef, useState } from 'react';

import { mentionName } from '../../utils/mentions';
import { cx } from '../../utils/cx';
import { MemberAvatar } from '../shared/WorkBadges';

import styles from './TaskDrawer.module.scss';

import type { TextareaHTMLAttributes } from 'react';
import type { WorkTeamMember } from '../../types/workTypes';

const MAX_SUGGESTIONS = 6;
/** `@` at the start or after whitespace, then the word being typed */
const QUERY_BEFORE_CARET = /(^|\s)@([^\s@]{0,30})$/;

interface MentionTextareaProps extends Omit<
  TextareaHTMLAttributes<HTMLTextAreaElement>,
  'value' | 'onChange'
> {
  value: string;
  onChange: (value: string) => void;
  members: WorkTeamMember[];
  /** Called when someone is picked from the list */
  onMention: (name: string, userId: string) => void;
}

interface ActiveQuery {
  /** Index of the `@` in the text */
  start: number;
  query: string;
}

/** Textarea that suggests team members after `@` and inserts `@Name` */
export const MentionTextarea = ({
  value,
  onChange,
  members,
  onMention,
  onKeyDown,
  ...textareaProps
}: MentionTextareaProps) => {
  const ref = useRef<HTMLTextAreaElement>(null);
  const listId = useId();
  const [active, setActive] = useState<ActiveQuery | null>(null);
  const [highlight, setHighlight] = useState(0);

  const suggestions = useMemo(() => {
    if (!active) return [];
    const q = active.query.toLowerCase();
    return members
      .filter((m) => m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q))
      .slice(0, MAX_SUGGESTIONS);
  }, [active, members]);
  const isOpen = !!active && suggestions.length > 0;

  function readQuery(text: string, caret: number) {
    const match = QUERY_BEFORE_CARET.exec(text.slice(0, caret));
    if (!match) {
      setActive(null);
      return;
    }
    setActive({ start: caret - match[2].length - 1, query: match[2] });
    setHighlight(0);
  }

  function pick(member: WorkTeamMember) {
    if (!active) return;
    const name = mentionName(member.name);
    const end = active.start + 1 + active.query.length;
    const insert = `@${name} `;
    const next = value.slice(0, active.start) + insert + value.slice(end);
    onChange(next);
    onMention(name, member.id);
    setActive(null);
    const caret = active.start + insert.length;
    requestAnimationFrame(() => {
      ref.current?.focus();
      ref.current?.setSelectionRange(caret, caret);
    });
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const step = e.key === 'ArrowDown' ? 1 : -1;
        setHighlight((h) => (h + step + suggestions.length) % suggestions.length);
        return;
      }
      if ((e.key === 'Enter' && !e.metaKey && !e.ctrlKey) || e.key === 'Tab') {
        e.preventDefault();
        pick(suggestions[highlight]);
        return;
      }
      if (e.key === 'Escape') {
        // Close only the list, not the editor or the drawer
        e.preventDefault();
        e.stopPropagation();
        e.nativeEvent.stopImmediatePropagation();
        setActive(null);
        return;
      }
    }
    onKeyDown?.(e);
  }

  return (
    <div className={styles.mentionWrap}>
      <textarea
        {...textareaProps}
        ref={ref}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          readQuery(e.target.value, e.target.selectionStart);
        }}
        onKeyDown={handleKeyDown}
        onClick={(e) => readQuery(value, e.currentTarget.selectionStart)}
        onBlur={() => setActive(null)}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={isOpen}
        aria-controls={isOpen ? listId : undefined}
        aria-activedescendant={isOpen ? `${listId}-${highlight}` : undefined}
      />
      {isOpen && (
        <ul id={listId} role="listbox" aria-label="Mention someone" className={styles.mentionList}>
          {suggestions.map((m, i) => (
            <li
              key={m.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === highlight}
              className={cx(styles.mentionOption, i === highlight && styles.mentionOptionActive)}
              // mousedown, not click: runs before the textarea's blur closes the list
              onMouseDown={(e) => {
                e.preventDefault();
                pick(m);
              }}
              onMouseEnter={() => setHighlight(i)}
            >
              <MemberAvatar member={m} size="xs" />
              <span className={styles.mentionName}>{m.name}</span>
              <span className={styles.mentionEmail}>{m.email}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
