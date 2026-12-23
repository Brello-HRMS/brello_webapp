import { Modal } from '../../../../components/common/Modal/Modal';
import { Button } from '../../../../components/ui/Button/Button';

import styles from './Settings.module.scss';

import type { ReactNode } from 'react';

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  description: ReactNode;
  confirmLabel?: string;
  isLoading?: boolean;
  /** Keeps the confirm button disabled, e.g. until a type-to-confirm check passes */
  confirmDisabled?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/** Small destructive-action confirmation used across settings sections */
export const ConfirmDialog = ({
  isOpen,
  title,
  description,
  confirmLabel = 'Delete',
  isLoading = false,
  confirmDisabled = false,
  onConfirm,
  onClose,
}: ConfirmDialogProps) => (
  <Modal isOpen={isOpen} onClose={onClose} className={styles.dialog}>
    <div className={styles.dialogBody} role="alertdialog" aria-labelledby="work-confirm-title">
      <h2 id="work-confirm-title" className={styles.dialogTitle}>
        {title}
      </h2>
      <div className={styles.dialogText}>{description}</div>
    </div>
    <div className={styles.dialogFooter}>
      <Button type="button" variant="outline" onClick={onClose}>
        Cancel
      </Button>
      <Button
        type="button"
        className={styles.dangerButton}
        isLoading={isLoading}
        disabled={confirmDisabled}
        onClick={onConfirm}
      >
        {confirmLabel}
      </Button>
    </div>
  </Modal>
);
