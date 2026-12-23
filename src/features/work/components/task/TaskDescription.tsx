import { useState } from 'react';

import { MarkdownEditor } from '../../../../components/common/MarkdownEditor/MarkdownEditor';
import { Button } from '../../../../components/ui/Button/Button';
import { useUpdateWorkTask } from '../../hooks/useWorkTaskMutations';

import styles from './TaskDrawer.module.scss';

import type { WorkTask } from '../../types/workTypes';

interface TaskDescriptionProps {
  task: WorkTask;
  projectId: string;
  canEdit: boolean;
}

export const TaskDescription = ({ task, projectId, canEdit }: TaskDescriptionProps) => {
  const updateTask = useUpdateWorkTask(projectId);
  const [draft, setDraft] = useState<string | null>(null);
  const description = task.description ?? '';
  const isEditing = draft !== null;

  function handleSave() {
    if (draft !== null && draft !== description) {
      updateTask.mutate({ taskId: task.id, payload: { description: draft } });
    }
    setDraft(null);
  }

  return (
    <section className={styles.section} aria-labelledby="task-description-heading">
      <h3 id="task-description-heading" className={styles.sectionTitle}>
        Description
      </h3>

      {isEditing ? (
        <div
          className={styles.descriptionEditor}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') handleSave();
            if (e.key === 'Escape') e.stopPropagation();
          }}
        >
          <MarkdownEditor value={draft} onChange={setDraft} height={280} />
          <div className={styles.editorActions}>
            <Button size="sm" onClick={handleSave} isLoading={updateTask.isPending}>
              Save
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setDraft(null)}>
              Cancel
            </Button>
            <span className={styles.hint}>⌘/Ctrl + Enter to save</span>
          </div>
        </div>
      ) : description ? (
        <div
          className={canEdit ? styles.descriptionPreviewEditable : styles.descriptionPreview}
          onClick={() => canEdit && setDraft(description)}
          role={canEdit ? 'button' : undefined}
          tabIndex={canEdit ? 0 : undefined}
          onKeyDown={(e) => canEdit && e.key === 'Enter' && setDraft(description)}
          aria-label={canEdit ? 'Edit description' : undefined}
        >
          <MarkdownEditor value={description} previewOnly />
        </div>
      ) : canEdit ? (
        <button type="button" className={styles.placeholderButton} onClick={() => setDraft('')}>
          Add a description…
        </button>
      ) : (
        <p className={styles.muted}>No description.</p>
      )}
    </section>
  );
};
