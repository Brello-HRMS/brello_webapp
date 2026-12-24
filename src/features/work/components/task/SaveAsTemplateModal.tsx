import { useState, type FormEvent } from 'react';

import { Modal } from '../../../../components/common/Modal/Modal';
import { Button } from '../../../../components/ui/Button/Button';
import { Input } from '../../../../components/ui/Input/Input';
import { useSaveTaskAsTemplate } from '../../hooks/useWorkWatchersTemplates';
import styles from '../shared/ResolutionModal.module.scss';

import type { WorkTask } from '../../types/workTypes';

interface SaveAsTemplateModalProps {
  projectId: string;
  task: WorkTask;
  onClose: () => void;
}

/** Names a template made from a task (its fields and sub-item titles). */
export const SaveAsTemplateModal = ({ projectId, task, onClose }: SaveAsTemplateModalProps) => {
  const [name, setName] = useState(task.title.slice(0, 80));
  const save = useSaveTaskAsTemplate(projectId);
  const trimmed = name.trim();

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!trimmed) return;
    save.mutate({ taskId: task.id, name: trimmed }, { onSuccess: onClose });
  }

  return (
    <Modal isOpen onClose={onClose} className={styles.modal}>
      <form onSubmit={handleSubmit}>
        <div className={styles.body}>
          <h2 className={styles.title}>Save as template</h2>
          <p className={styles.text}>
            Keeps the type, priority, description, labels, points and sub-item titles of{' '}
            {task.task_key}. Pick it when creating a task.
          </p>
          <Input
            label="Template name"
            name="template-name"
            value={name}
            maxLength={80}
            autoFocus
            required
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <footer className={styles.footer}>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={!trimmed || save.isPending}>
            {save.isPending ? 'Saving…' : 'Save template'}
          </Button>
        </footer>
      </form>
    </Modal>
  );
};
