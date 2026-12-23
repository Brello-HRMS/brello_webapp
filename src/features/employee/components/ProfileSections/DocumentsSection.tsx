import React, { useRef, useState } from 'react';
import { CreditCard, ExternalLink, File, FileText, Trash2, Upload } from 'lucide-react';

import { Button, Select, WarningModal } from '../../../../components/common';
import { Input } from '../../../../components/ui/Input/Input';
import { resolveAssetUrl } from '../../../../utils/assetUrl';
import { validateFileUpload } from '../../../../utils/validation';
import { showToast } from '../../../ToastFeature/ShowToast';

import { SectionCard } from './SectionCard';
import styles from './ProfileSections.module.scss';

import type { DocumentItem } from '../../types/employeeType';

const DOCUMENT_CATEGORIES = [
  { value: 'AADHAAR', label: 'Aadhaar card' },
  { value: 'PAN', label: 'PAN card' },
  { value: 'OFFER_LETTER', label: 'Offer letter' },
  { value: 'OTHER', label: 'Other' },
];

const categoryLabel = (c: string) =>
  DOCUMENT_CATEGORIES.find((d) => d.value === c)?.label ?? c.replace(/_/g, ' ').toLowerCase();

const formatSize = (bytes?: number | null) => {
  if (!bytes || bytes <= 0) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const iconFor = (category: string) =>
  category === 'AADHAAR' ? (
    <CreditCard size={16} />
  ) : category === 'PAN' ? (
    <FileText size={16} />
  ) : (
    <File size={16} />
  );

interface DocumentsSectionProps {
  documents: DocumentItem[];
  canUpload: boolean;
  onUpload: (file: File, meta: { name: string; category: string }) => Promise<unknown>;
  /** Omit when documents can't be removed from this profile */
  onDelete?: (id: string) => Promise<unknown>;
}

/** Documents list with an upload form behind "+ Add" and a confirmed delete. */
export const DocumentsSection: React.FC<DocumentsSectionProps> = ({
  documents,
  canUpload,
  onUpload,
  onDelete,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [category, setCategory] = useState('AADHAAR');
  const [name, setName] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [toDelete, setToDelete] = useState<DocumentItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const reset = () => {
    setIsAdding(false);
    setCategory('AADHAAR');
    setName('');
    setFile(null);
  };

  const pickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0] ?? null;
    e.target.value = '';
    if (!picked) return;
    const error = validateFileUpload(picked, { maxSizeBytes: 10 * 1024 * 1024, label: 'Document' });
    if (error) {
      showToast(error, 'error');
      return;
    }
    setFile(picked);
  };

  const upload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setIsUploading(true);
    try {
      const fallbackName = category === 'OTHER' ? file.name : categoryLabel(category);
      await onUpload(file, { name: name.trim() || fallbackName, category });
      reset();
    } catch {
      // reported by the caller
    } finally {
      setIsUploading(false);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete || !onDelete) return;
    setIsDeleting(true);
    try {
      await onDelete(toDelete.id);
      setToDelete(null);
    } catch {
      // reported by the caller
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <SectionCard
      title="Documents"
      onAdd={canUpload && !isAdding ? () => setIsAdding(true) : undefined}
    >
      {isAdding && (
        <form className={`${styles.form} ${styles.inlineForm}`} onSubmit={upload} noValidate>
          <div className={styles.formRow}>
            <Select
              label="Type"
              options={DOCUMENT_CATEGORIES}
              value={category}
              onChange={(v) => setCategory(String(v))}
            />
            <Input
              label={category === 'OTHER' ? 'Name' : 'Name (optional)'}
              placeholder={category === 'OTHER' ? 'e.g. Relieving letter' : categoryLabel(category)}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <input ref={fileRef} type="file" hidden onChange={pickFile} />
          <div className={styles.inlineAdd}>
            <span className={styles.note}>{file ? file.name : 'PDF or image, up to 10 MB'}</span>
            <Button type="button" variant="secondary" onClick={() => fileRef.current?.click()}>
              <Upload size={14} /> {file ? 'Change file' : 'Choose file'}
            </Button>
          </div>
          <div className={styles.formActions}>
            <Button type="button" variant="secondary" onClick={reset} disabled={isUploading}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isUploading} disabled={!file}>
              Upload
            </Button>
          </div>
        </form>
      )}

      {documents.length === 0 && !isAdding ? (
        <p className={styles.empty}>No documents yet.</p>
      ) : (
        <ul className={styles.list}>
          {documents.map((doc) => {
            const url = resolveAssetUrl(doc.url);
            return (
              <li key={doc.id} className={styles.item}>
                <div className={styles.itemActions}>{iconFor(doc.category)}</div>
                <div className={styles.itemMain} style={{ flex: 1 }}>
                  <strong>{doc.name}</strong>
                  <span>
                    {[categoryLabel(doc.category), formatSize(doc.size)]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </div>
                <div className={styles.itemActions}>
                  {url && (
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.iconButton}
                      aria-label={`Open ${doc.name}`}
                    >
                      <ExternalLink size={14} />
                    </a>
                  )}
                  {canUpload && onDelete && (
                    <button
                      type="button"
                      className={`${styles.iconButton} ${styles.iconButtonDanger}`}
                      onClick={() => setToDelete(doc)}
                      aria-label={`Delete ${doc.name}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <WarningModal
        isOpen={!!toDelete}
        onClose={() => setToDelete(null)}
        title="Delete this document?"
        description={toDelete ? `${toDelete.name} will be removed from the profile.` : ''}
        actionLabel="Delete"
        onAction={() => void confirmDelete()}
        isActionLoading={isDeleting}
      />
    </SectionCard>
  );
};
