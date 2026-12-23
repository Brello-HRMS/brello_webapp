import { useState } from 'react';

import { Modal } from '../../../../components/common/Modal/Modal';
import { Button } from '../../../../components/ui/Button/Button';
import { cx } from '../../utils/cx';

import styles from './ResolutionModal.module.scss';

export const RESOLUTIONS = ['Done', "Won't do", 'Duplicate', 'Cannot reproduce'] as const;

interface ResolutionModalProps {
  isOpen: boolean;
  taskKey: string;
  statusName: string;
  onCancel: () => void;
  onConfirm: (resolution: string) => void;
}

/** Shown when a task moves into a status configured with "requires resolution" */
export const ResolutionModal = ({
  isOpen,
  taskKey,
  statusName,
  onCancel,
  onConfirm,
}: ResolutionModalProps) => {
  const [value, setValue] = useState<string>(RESOLUTIONS[0]);

  return (
    <Modal isOpen={isOpen} onClose={onCancel} className={styles.modal}>
      <div className={styles.body}>
        <h2 className={styles.title}>Resolve {taskKey}</h2>
        <p className={styles.text}>
          Moving to <strong>{statusName}</strong> needs a resolution.
        </p>
        <div className={styles.options} role="radiogroup" aria-label="Resolution">
          {RESOLUTIONS.map((r) => (
            <button
              key={r}
              type="button"
              role="radio"
              aria-checked={value === r}
              className={cx(styles.option, value === r && styles.optionActive)}
              onClick={() => setValue(r)}
            >
              {r}
            </button>
          ))}
        </div>
      </div>
      <footer className={styles.footer}>
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button onClick={() => onConfirm(value)}>Resolve</Button>
      </footer>
    </Modal>
  );
};
