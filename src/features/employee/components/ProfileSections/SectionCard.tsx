import React from 'react';
import { Pencil, Plus } from 'lucide-react';

import { Button } from '../../../../components/common';

import styles from './ProfileSections.module.scss';

interface SectionCardProps {
  title: string;
  /** Shows a pencil "Edit" button in the header */
  onEdit?: () => void;
  /** Shows a "+ Add" button in the header */
  onAdd?: () => void;
  addLabel?: string;
  children: React.ReactNode;
  id?: string;
}

/** A profile card: title, one header action (Edit or + Add) and its content. */
export const SectionCard = React.forwardRef<HTMLElement, SectionCardProps>(
  ({ title, onEdit, onAdd, addLabel = 'Add', children, id }, ref) => (
    <section className={styles.card} ref={ref} id={id} aria-label={title}>
      <header className={styles.cardHeader}>
        <h3 className={styles.cardTitle}>{title}</h3>
        {onEdit && (
          <button type="button" className={styles.headerAction} onClick={onEdit}>
            <Pencil size={13} aria-hidden /> Edit
          </button>
        )}
        {onAdd && (
          <button type="button" className={styles.headerAction} onClick={onAdd}>
            <Plus size={14} aria-hidden /> {addLabel}
          </button>
        )}
      </header>
      {children}
    </section>
  ),
);
SectionCard.displayName = 'SectionCard';

interface FormActionsProps {
  onCancel: () => void;
  isSaving?: boolean;
  saveLabel?: string;
}

/** Cancel / Save row at the bottom of an inline edit form. */
export const FormActions: React.FC<FormActionsProps> = ({
  onCancel,
  isSaving,
  saveLabel = 'Save',
}) => (
  <div className={styles.formActions}>
    <Button type="button" variant="secondary" onClick={onCancel} disabled={isSaving}>
      Cancel
    </Button>
    <Button type="submit" variant="primary" isLoading={isSaving}>
      {saveLabel}
    </Button>
  </div>
);

/** Label / value rows for a card's read view. */
export const InfoRows: React.FC<{ rows: Array<{ label: string; value: React.ReactNode }> }> = ({
  rows,
}) => (
  <dl className={styles.infoRows}>
    {rows.map((row) => (
      <div key={row.label} className={styles.infoRow}>
        <dt>{row.label}</dt>
        <dd>{row.value}</dd>
      </div>
    ))}
  </dl>
);
