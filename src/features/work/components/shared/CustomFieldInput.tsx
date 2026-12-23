import { ExternalLink } from 'lucide-react';

import { PickerMenu } from './PickerMenu';
import styles from './WorkFields.module.scss';

import type { WorkCustomField } from '../../types/workTypes';

interface CustomFieldInputProps {
  field: WorkCustomField;
  value: unknown;
  onChange: (value: unknown) => void;
  disabled?: boolean;
  /** Commit on blur (drawer) vs on every change (forms) */
  commitOnBlur?: boolean;
}

const asString = (value: unknown): string =>
  value === undefined || value === null ? '' : String(value);

/** Renders the right control for each custom field type */
export const CustomFieldInput = ({
  field,
  value,
  onChange,
  disabled = false,
  commitOnBlur = false,
}: CustomFieldInputProps) => {
  const optionLabel = (v: string) => field.options.find((o) => o.value === v)?.label ?? v;

  switch (field.field_type) {
    case 'BOOLEAN':
      return (
        <label className={styles.checkboxField}>
          <input
            type="checkbox"
            checked={value === true}
            disabled={disabled}
            onChange={(e) => onChange(e.target.checked)}
          />
          <span>{value === true ? 'Yes' : 'No'}</span>
        </label>
      );

    case 'SELECT':
      return (
        <PickerMenu
          value={asString(value) || null}
          disabled={disabled}
          options={field.options.map((o) => ({
            value: o.value,
            label: o.label,
            icon: o.color ? (
              <span className={styles.optionDot} style={{ backgroundColor: o.color }} />
            ) : undefined,
          }))}
          onChange={onChange}
          footer={(close) =>
            value ? (
              <button
                type="button"
                className={styles.pickerClear}
                onClick={() => {
                  onChange(null);
                  close();
                }}
              >
                Clear
              </button>
            ) : null
          }
          trigger={() => (
            <span className={styles.fieldValue}>
              {value ? (
                optionLabel(asString(value))
              ) : (
                <span className={styles.placeholder}>Select…</span>
              )}
            </span>
          )}
        />
      );

    case 'MULTI_SELECT': {
      const selected = Array.isArray(value) ? (value as string[]) : [];
      return (
        <PickerMenu
          multiple
          value={selected}
          disabled={disabled}
          options={field.options.map((o) => ({ value: o.value, label: o.label }))}
          onChange={onChange}
          trigger={() => (
            <span className={styles.fieldValue}>
              {selected.length ? (
                selected.map(optionLabel).join(', ')
              ) : (
                <span className={styles.placeholder}>Select…</span>
              )}
            </span>
          )}
        />
      );
    }

    case 'DATE':
      return (
        <input
          type="date"
          className={styles.textInput}
          value={asString(value)}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value || null)}
        />
      );

    case 'NUMBER':
      return commitOnBlur ? (
        <input
          key={asString(value)}
          type="number"
          className={styles.textInput}
          defaultValue={asString(value)}
          disabled={disabled}
          onBlur={(e) => {
            const next = e.target.value === '' ? null : Number(e.target.value);
            if (next !== value) onChange(next);
          }}
        />
      ) : (
        <input
          type="number"
          className={styles.textInput}
          value={asString(value)}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
        />
      );

    case 'URL':
    case 'TEXT':
    default: {
      const isUrl = field.field_type === 'URL';
      const input = commitOnBlur ? (
        <input
          key={asString(value)}
          type={isUrl ? 'url' : 'text'}
          className={styles.textInput}
          defaultValue={asString(value)}
          disabled={disabled}
          placeholder={isUrl ? 'https://' : 'Empty'}
          onBlur={(e) => {
            const next = e.target.value.trim() || null;
            if (next !== (value ?? null)) onChange(next);
          }}
        />
      ) : (
        <input
          type={isUrl ? 'url' : 'text'}
          className={styles.textInput}
          value={asString(value)}
          disabled={disabled}
          placeholder={isUrl ? 'https://' : ''}
          onChange={(e) => onChange(e.target.value)}
        />
      );
      if (isUrl && value) {
        return (
          <span className={styles.urlField}>
            {input}
            <a
              href={asString(value)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open link"
              className={styles.urlOpen}
            >
              <ExternalLink size={14} />
            </a>
          </span>
        );
      }
      return input;
    }
  }
};
