import { useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Columns3, RotateCcw } from 'lucide-react';

import { useOnClickOutside } from '../../../../hooks/useOnClickOutside';
import { cx } from '../../utils/cx';

import { moveColumn, toggleColumn, type ListColumn, type ListColumnDef } from './listColumns';
import styles from './List.module.scss';

interface ListColumnsMenuProps {
  columns: ListColumn[];
  available: ListColumnDef[];
  onChange: (next: ListColumn[]) => void;
  onReset: () => void;
}

/** Show, hide and reorder List columns. Widths are set by dragging headers. */
export const ListColumnsMenu = ({
  columns,
  available,
  onChange,
  onReset,
}: ListColumnsMenuProps) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useOnClickOutside(ref, () => setOpen(false));

  const shownIds = new Set(columns.map((c) => c.def.id));
  const hidden = available.filter((c) => !shownIds.has(c.id));

  return (
    <div className={styles.columnsMenuWrap} ref={ref}>
      <button
        type="button"
        className={styles.toolbarChip}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((v) => !v)}
      >
        <Columns3 size={14} aria-hidden />
        Columns
      </button>
      {open && (
        <div
          className={styles.columnsMenu}
          role="dialog"
          aria-label="Choose columns"
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              setOpen(false);
            }
          }}
        >
          <p className={styles.columnsHint}>Task is always shown. Drag a header edge to resize.</p>
          <ul className={styles.columnsList} aria-label="Shown columns">
            {columns.map((c, i) => (
              <li key={c.def.id} className={styles.columnsItem}>
                <label className={styles.columnsLabel}>
                  <input
                    type="checkbox"
                    checked
                    onChange={() => onChange(toggleColumn(columns, c.def))}
                  />
                  {c.def.label}
                </label>
                <button
                  type="button"
                  className={styles.columnsMove}
                  disabled={i === 0}
                  onClick={() => onChange(moveColumn(columns, c.def.id, -1))}
                  aria-label={`Move ${c.def.label} left`}
                >
                  <ArrowUp size={13} />
                </button>
                <button
                  type="button"
                  className={styles.columnsMove}
                  disabled={i === columns.length - 1}
                  onClick={() => onChange(moveColumn(columns, c.def.id, 1))}
                  aria-label={`Move ${c.def.label} right`}
                >
                  <ArrowDown size={13} />
                </button>
              </li>
            ))}
          </ul>
          {hidden.length > 0 && (
            <>
              <p className={styles.columnsGroup}>More columns</p>
              <ul className={styles.columnsList} aria-label="Hidden columns">
                {hidden.map((def) => (
                  <li key={def.id} className={styles.columnsItem}>
                    <label className={cx(styles.columnsLabel, styles.columnsLabelOff)}>
                      <input
                        type="checkbox"
                        checked={false}
                        onChange={() => onChange(toggleColumn(columns, def))}
                      />
                      {def.label}
                      {def.field && <span className={styles.columnsTag}>Custom</span>}
                    </label>
                  </li>
                ))}
              </ul>
            </>
          )}
          <button type="button" className={styles.columnsReset} onClick={onReset}>
            <RotateCcw size={13} aria-hidden />
            Reset to default
          </button>
        </div>
      )}
    </div>
  );
};
