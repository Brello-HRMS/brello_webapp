import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Check, Search } from 'lucide-react';

import { useOnClickOutside } from '../../../../hooks/useOnClickOutside';
import { cx } from '../../utils/cx';

import styles from './WorkShared.module.scss';

export interface PickerOption {
  value: string;
  label: string;
  icon?: ReactNode;
  hint?: string;
  disabled?: boolean;
  /** Section heading; consecutive options with the same group share one heading */
  group?: string;
}

interface PickerMenuBaseProps {
  options: PickerOption[];
  /** Rendered as the clickable trigger. Receives open state for styling. */
  trigger: (open: boolean) => ReactNode;
  searchable?: boolean;
  placeholder?: string;
  align?: 'left' | 'right';
  disabled?: boolean;
  emptyText?: string;
  /** Optional content above the search and options (e.g. saved views) */
  header?: (close: () => void) => ReactNode;
  /** Optional footer (e.g. "Clear") */
  footer?: (close: () => void) => ReactNode;
  className?: string;
  ariaLabel?: string;
}

interface SinglePickerProps extends PickerMenuBaseProps {
  multiple?: false;
  value: string | null;
  onChange: (value: string) => void;
}

interface MultiPickerProps extends PickerMenuBaseProps {
  multiple: true;
  value: string[];
  onChange: (value: string[]) => void;
}

export type PickerMenuProps = SinglePickerProps | MultiPickerProps;

/**
 * Lightweight dropdown used for inline edits (status, assignee, priority…).
 * Single mode closes on select; multi mode toggles values and stays open.
 */
export const PickerMenu = (props: PickerMenuProps) => {
  const {
    options,
    trigger,
    searchable = options.length > 7,
    placeholder = 'Search…',
    align = 'left',
    disabled = false,
    emptyText = 'No matches',
    footer,
    header,
    className,
    ariaLabel,
  } = props;

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useOnClickOutside(containerRef, () => {
    if (open) setOpen(false);
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) => o.label.toLowerCase().includes(q) || o.hint?.toLowerCase().includes(q),
    );
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    if (searchable) setTimeout(() => searchRef.current?.focus(), 0);
  }, [open, searchable]);

  const isSelected = (value: string) =>
    props.multiple ? props.value.includes(value) : props.value === value;

  function handleSelect(option: PickerOption) {
    if (option.disabled) return;
    if (props.multiple) {
      const next = props.value.includes(option.value)
        ? props.value.filter((v) => v !== option.value)
        : [...props.value, option.value];
      props.onChange(next);
      return;
    }
    props.onChange(option.value);
    setOpen(false);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (!open) return;
    // Inputs in the header or footer (e.g. "name this view") handle their own keys
    const target = e.target as HTMLElement;
    if (
      e.key !== 'Escape' &&
      target !== searchRef.current &&
      target.closest('input, textarea, select')
    ) {
      return;
    }
    if (e.key === 'Escape') {
      e.stopPropagation();
      setOpen(false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, filtered.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const option = filtered[activeIndex];
      if (option) handleSelect(option);
    }
  }

  return (
    <div
      ref={containerRef}
      className={cx(styles.picker, className)}
      onKeyDown={handleKeyDown}
      onClick={(e) => e.stopPropagation()}
      // Keep drag sensors on draggable parents (cards, rows) from hijacking the picker
      onPointerDown={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        className={styles.pickerTrigger}
        onClick={() => !disabled && setOpen((o) => !o)}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
      >
        {trigger(open)}
      </button>

      {open && (
        <div className={cx(styles.pickerMenu, align === 'right' && styles.pickerMenuRight)}>
          {header && <div className={styles.pickerHeader}>{header(() => setOpen(false))}</div>}
          {searchable && (
            <div className={styles.pickerSearch}>
              <Search size={14} aria-hidden />
              <input
                ref={searchRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                }}
                placeholder={placeholder}
                aria-label={placeholder}
              />
            </div>
          )}
          <ul className={styles.pickerList} role="listbox" aria-multiselectable={props.multiple}>
            {filtered.length === 0 && <li className={styles.pickerEmpty}>{emptyText}</li>}
            {filtered.map((option, index) => [
              option.group && option.group !== filtered[index - 1]?.group ? (
                <li
                  key={`group:${option.group}`}
                  role="presentation"
                  className={styles.pickerGroup}
                >
                  {option.group}
                </li>
              ) : null,
              <li
                key={option.value}
                role="option"
                aria-selected={isSelected(option.value)}
                aria-disabled={option.disabled}
                className={cx(
                  styles.pickerOption,
                  index === activeIndex && styles.pickerOptionActive,
                  option.disabled && styles.pickerOptionDisabled,
                )}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => handleSelect(option)}
              >
                {option.icon && <span className={styles.pickerOptionIcon}>{option.icon}</span>}
                <span className={styles.pickerOptionText}>
                  <span>{option.label}</span>
                  {option.hint && <span className={styles.pickerOptionHint}>{option.hint}</span>}
                </span>
                {isSelected(option.value) && <Check size={14} className={styles.pickerCheck} />}
              </li>,
            ])}
          </ul>
          {footer && <div className={styles.pickerFooter}>{footer(() => setOpen(false))}</div>}
        </div>
      )}
    </div>
  );
};
