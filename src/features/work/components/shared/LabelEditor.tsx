import { useState, type KeyboardEvent } from 'react';

import { LabelChip } from './WorkBadges';
import styles from './WorkFields.module.scss';

interface LabelEditorProps {
  value: string[];
  onChange: (labels: string[]) => void;
  /** Existing labels in the project, offered as suggestions */
  suggestions?: string[];
  disabled?: boolean;
  placeholder?: string;
}

const normalize = (label: string) => label.trim().toLowerCase().replace(/\s+/g, '-').slice(0, 40);

export const LabelEditor = ({
  value,
  onChange,
  suggestions = [],
  disabled = false,
  placeholder = 'Add label…',
}: LabelEditorProps) => {
  const [draft, setDraft] = useState('');
  const [focused, setFocused] = useState(false);

  const draftKey = normalize(draft);
  const matches = suggestions
    .filter((s) => !value.includes(s) && (!draftKey || s.includes(draftKey)))
    .slice(0, 6);

  function addLabel(raw: string) {
    const label = normalize(raw);
    if (!label || value.includes(label)) {
      setDraft('');
      return;
    }
    onChange([...value, label]);
    setDraft('');
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addLabel(draft);
    } else if (e.key === 'Backspace' && !draft && value.length) {
      onChange(value.slice(0, -1));
    }
  }

  return (
    <div className={styles.labelEditor}>
      <div className={styles.labelEditorBox}>
        {value.map((label) => (
          <LabelChip
            key={label}
            label={label}
            onRemove={disabled ? undefined : () => onChange(value.filter((l) => l !== label))}
          />
        ))}
        {!disabled && (
          <input
            className={styles.labelEditorInput}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            onFocus={() => setFocused(true)}
            onBlur={() => {
              setFocused(false);
              if (draft.trim()) addLabel(draft);
            }}
            placeholder={value.length ? '' : placeholder}
            aria-label="Add label"
          />
        )}
      </div>
      {focused && matches.length > 0 && (
        <div className={styles.labelSuggestions}>
          {matches.map((s) => (
            <button
              key={s}
              type="button"
              className={styles.labelSuggestion}
              onMouseDown={(e) => {
                e.preventDefault();
                addLabel(s);
              }}
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
