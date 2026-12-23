import { useState } from 'react';

import { Modal } from '../../../../components/common/Modal/Modal';
import { Button } from '../../../../components/ui/Button/Button';
import { cx } from '../../utils/cx';

import styles from './ResolutionModal.module.scss';

export const RESOLUTIONS = ['Done', "Won't do", 'Duplicate', 'Cannot reproduce'] as const;

/** Plain "Done" is applied without asking; the dialog is for the other outcomes */
const OTHER_RESOLUTIONS = RESOLUTIONS.filter((r) => r !== 'Done');

interface ResolutionModalProps {
  isOpen: boolean;
  taskKey: string;
  statusName: string;
  onCancel: () => void;
  onConfirm: (resolution: string) => void;
}

/** Closes a task with a resolution other than "Done" (Won't do, Duplicate…) */
export const ResolutionModal = ({
  isOpen,
  taskKey,
  statusName,
  onCancel,
  onConfirm,
}: ResolutionModalProps) => {
  const [value, setValue] = useState<string>(OTHER_RESOLUTIONS[0]);

  return (
    <Modal isOpen={isOpen} onClose={onCancel} className={styles.modal}>
      <div className={styles.body}>
        <h2 className={styles.title}>Close {taskKey}</h2>
        <p className={styles.text}>
          Moves the task to <strong>{statusName}</strong>. Why is it being closed?
        </p>
        <div className={styles.options} role="radiogroup" aria-label="Resolution">
          {OTHER_RESOLUTIONS.map((r) => (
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
        <Button onClick={() => onConfirm(value)}>Close task</Button>
      </footer>
    </Modal>
  );
};
