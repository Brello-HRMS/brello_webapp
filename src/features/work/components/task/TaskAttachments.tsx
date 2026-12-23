import { useRef, useState } from 'react';
import { ExternalLink, FileText, Link2, Paperclip, Trash2, Upload } from 'lucide-react';

import {
  useAddTaskAttachment,
  useDeleteTaskAttachment,
  useTaskAttachments,
} from '../../hooks/useWorkTaskDetail';
import { showToast } from '../../../ToastFeature/ShowToast';
import {
  formatBytes,
  isDocumentAttachment,
  MAX_ATTACHMENT_BYTES,
  resolveAttachmentUrl,
  uploadWorkAttachmentFile,
} from '../../utils/workAttachments';
import { formatRelative } from '../../utils/workFormat';
import { getWorkErrorMessage } from '../../utils/workErrors';

import styles from './TaskDrawer.module.scss';

import type { WorkTaskAttachment } from '../../types/workTypes';

interface TaskAttachmentsProps {
  taskId: string;
  canEdit: boolean;
}

export const TaskAttachments = ({ taskId, canEdit }: TaskAttachmentsProps) => {
  const { data: attachments = [] } = useTaskAttachments(taskId);
  const addAttachment = useAddTaskAttachment(taskId);
  const deleteAttachment = useDeleteTaskAttachment(taskId);
  const fileRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isLinking, setIsLinking] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');

  async function handleFiles(files: FileList | null) {
    if (!files?.length) return;
    setIsUploading(true);
    for (const file of Array.from(files)) {
      if (file.size > MAX_ATTACHMENT_BYTES) {
        showToast(`${file.name} is larger than 50 MB`, 'error');
        continue;
      }
      try {
        const fileUrl = await uploadWorkAttachmentFile(file);
        await addAttachment.mutateAsync({
          file_name: file.name,
          file_url: fileUrl,
          mime_type: file.type || undefined,
          file_size: file.size,
        });
      } catch (error) {
        showToast(getWorkErrorMessage(error, `Could not upload ${file.name}`), 'error');
      }
    }
    setIsUploading(false);
    if (fileRef.current) fileRef.current.value = '';
  }

  function handleAddLink() {
    const url = linkUrl.trim();
    try {
      const parsed = new URL(url);
      if (!/^https?:$/.test(parsed.protocol)) throw new Error('bad protocol');
      addAttachment.mutate(
        { file_name: parsed.hostname + parsed.pathname.replace(/\/$/, ''), file_url: url },
        {
          onSuccess: () => {
            setLinkUrl('');
            setIsLinking(false);
          },
        },
      );
    } catch {
      showToast('Enter a full link starting with https://', 'warning');
    }
  }

  async function handleOpen(attachment: WorkTaskAttachment) {
    try {
      const url = await resolveAttachmentUrl(attachment);
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
      else showToast('This file is not available', 'error');
    } catch {
      showToast('This file could not be opened', 'error');
    }
  }

  if (!attachments.length && !canEdit) return null;

  return (
    <section
      className={styles.section}
      aria-labelledby="task-attachments-heading"
      onDragOver={(e) => canEdit && e.preventDefault()}
      onDrop={(e) => {
        if (!canEdit) return;
        e.preventDefault();
        void handleFiles(e.dataTransfer.files);
      }}
    >
      <div className={styles.sectionHeader}>
        <h3 id="task-attachments-heading" className={styles.sectionTitle}>
          Attachments{' '}
          {attachments.length > 0 && <span className={styles.count}>{attachments.length}</span>}
        </h3>
        {canEdit && (
          <div className={styles.sectionActions}>
            <button
              type="button"
              className={styles.textButton}
              onClick={() => fileRef.current?.click()}
              disabled={isUploading}
            >
              <Upload size={14} aria-hidden /> {isUploading ? 'Uploading…' : 'Upload'}
            </button>
            <button
              type="button"
              className={styles.textButton}
              onClick={() => setIsLinking((v) => !v)}
            >
              <Link2 size={14} aria-hidden /> Add link
            </button>
            <input
              ref={fileRef}
              type="file"
              multiple
              hidden
              onChange={(e) => void handleFiles(e.target.files)}
            />
          </div>
        )}
      </div>

      {isLinking && (
        <form
          className={styles.inlineForm}
          onSubmit={(e) => {
            e.preventDefault();
            handleAddLink();
          }}
        >
          <input
            autoFocus
            type="url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="https://…"
            aria-label="Link URL"
          />
          <button type="submit" disabled={!linkUrl.trim()}>
            Add
          </button>
        </form>
      )}

      {attachments.length > 0 ? (
        <ul className={styles.attachmentGrid}>
          {attachments.map((a) => (
            <li key={a.id} className={styles.attachment}>
              <button
                type="button"
                className={styles.attachmentMain}
                onClick={() => void handleOpen(a)}
              >
                {isDocumentAttachment(a) ? (
                  <FileText size={18} aria-hidden />
                ) : (
                  <ExternalLink size={18} aria-hidden />
                )}
                <span className={styles.attachmentText}>
                  <span className={styles.attachmentName}>{a.file_name}</span>
                  <span className={styles.attachmentMeta}>
                    {[formatBytes(a.file_size), formatRelative(a.created_at)]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </span>
              </button>
              {canEdit && (
                <button
                  type="button"
                  className={styles.iconButtonSm}
                  onClick={() => deleteAttachment.mutate(a.id)}
                  aria-label={`Remove ${a.file_name}`}
                >
                  <Trash2 size={14} />
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        canEdit && (
          <p className={styles.dropHint}>
            <Paperclip size={14} aria-hidden /> Drop files here or use Upload
          </p>
        )
      )}
    </section>
  );
};
