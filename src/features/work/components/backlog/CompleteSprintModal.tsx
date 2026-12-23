import { Modal } from '../../../../components/common/Modal/Modal';
import { Button } from '../../../../components/ui/Button/Button';
import { useCompleteWorkSprint } from '../../hooks/useWorkProjectResources';

import styles from './Backlog.module.scss';

import type { SprintTotals } from './backlogUtils';
import type { WorkSprint } from '../../types/workTypes';

interface CompleteSprintModalProps {
  projectId: string;
  sprint: WorkSprint | null;
  totals: SprintTotals | null;
  onClose: () => void;
}

export const CompleteSprintModal = ({
  projectId,
  sprint,
  totals,
  onClose,
}: CompleteSprintModalProps) => {
  const completeSprint = useCompleteWorkSprint(projectId);
  const unfinished = totals ? totals.count - totals.doneCount : 0;

  function handleComplete() {
    if (!sprint) return;
    completeSprint.mutate(sprint.id, { onSuccess: onClose });
  }

  return (
    <Modal isOpen={!!sprint} onClose={onClose} className={styles.modal}>
      <h2 className={styles.modalTitle}>Complete {sprint?.name}</h2>
      <div className={styles.modalBody}>
        <dl className={styles.completeSummary}>
          <div>
            <dt>Completed issues</dt>
            <dd>{totals?.doneCount ?? 0}</dd>
          </div>
          <div>
            <dt>Open issues</dt>
            <dd>{unfinished}</dd>
          </div>
          <div>
            <dt>Story points done</dt>
            <dd>
              {totals?.donePoints ?? 0}/{totals?.points ?? 0}
            </dd>
          </div>
        </dl>
        <p className={styles.modalText}>
          {unfinished > 0
            ? `${unfinished} open ${unfinished === 1 ? 'issue' : 'issues'} will move back to the backlog.`
            : 'Every issue in this sprint is done.'}{' '}
          Velocity counts done issues; an issue without story points counts as 1 point.
        </p>
      </div>
      <footer className={styles.modalFooter}>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={handleComplete} isLoading={completeSprint.isPending}>
          Complete sprint
        </Button>
      </footer>
    </Modal>
  );
};
