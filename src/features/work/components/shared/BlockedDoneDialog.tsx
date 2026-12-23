import { Modal } from '../../../../components/common/Modal/Modal';
import { Button } from '../../../../components/ui/Button/Button';

import styles from './ResolutionModal.module.scss';

import type { WorkTask } from '../../types/workTypes';

interface BlockedDoneDialogProps {
  isOpen: boolean;
  taskKey: string;
  statusName: string;
  blockers: WorkTask[];
  onCancel: () => void;
  onConfirm: () => void;
}

/** Warns before a task that still has open blockers is moved to a done status. */
export const BlockedDoneDialog = ({
  isOpen,
  taskKey,
  statusName,
  blockers,
  onCancel,
  onConfirm,
}: BlockedDoneDialogProps) => (
  <Modal isOpen={isOpen} onClose={onCancel} className={styles.modal}>
    <div className={styles.body} role="alertdialog" aria-labelledby="work-blocked-title">
      <h2 id="work-blocked-title" className={styles.title}>
        {taskKey} is still blocked
      </h2>
      <p className={styles.text}>
        {blockers.length === 1 ? 'This task is blocked by' : 'These open tasks block it'}:
      </p>
      <ul className={styles.blockerList}>
        {blockers.map((b) => (
          <li key={b.id}>
            <span className={styles.blockerKey}>{b.task_key}</span> {b.title}
          </li>
        ))}
      </ul>
      <p className={styles.text}>Move it to {statusName} anyway?</p>
    </div>
    <footer className={styles.footer}>
      <Button variant="outline" onClick={onCancel}>
        Cancel
      </Button>
      <Button onClick={onConfirm}>Move anyway</Button>
    </footer>
  </Modal>
);
