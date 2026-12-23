import React, { useEffect, useRef, useState } from 'react';
import { useForm, Controller, type SubmitHandler } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Upload, X, FileText, Loader2 } from 'lucide-react';

import { Dialog } from '../../../../components/common/Dialog/Dialog';
import { Input } from '../../../../components/ui/Input/Input';
import { TextArea } from '../../../../components/ui/TextArea/TextArea';
import { DatePicker } from '../../../../components/ui/DatePicker/DatePicker';
import { Button } from '../../../../components/common/Button/Button';
import { uploadDocumentUrl, uploadDocumentData } from '../../../../api/documents';
import { getAuthUser } from '../../../../utils/authUtils';
import { getLocalTodayIso } from '../../../../utils/validation';
import {
  addReimbursementSchema,
  type AddReimbursementFormData,
} from '../../validation/reimbursementSchema';
import { useCreateReimbursement, useUpdateReimbursement } from '../../hooks/useReimbursement';
import {
  REIMBURSEMENT_CATEGORY_LABELS,
  REIMBURSEMENT_CATEGORY_TITLES,
  ReimbursementCategory,
  type Reimbursement,
} from '../../types/reimbursementTypes';

import styles from './AddReimbursementModal.module.scss';

const CATEGORIES = Object.values(ReimbursementCategory);
const SUGGESTED_TITLES = new Set(Object.values(REIMBURSEMENT_CATEGORY_TITLES).filter(Boolean));

interface UploadedFile {
  documentId: string;
  name: string;
  size: number;
}

interface AddReimbursementModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingReimbursement?: Reimbursement | null;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const AddReimbursementModal: React.FC<AddReimbursementModalProps> = ({
  isOpen,
  onClose,
  editingReimbursement,
}) => {
  const { createReimbursement, isCreating } = useCreateReimbursement();
  const { updateReimbursement, isUpdating } = useUpdateReimbursement();

  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [attachmentError, setAttachmentError] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isEditing = !!editingReimbursement;
  const isSaving = isCreating || isUpdating;

  const {
    register,
    handleSubmit,
    control,
    reset,
    getValues,
    setValue,
    watch,
    formState: { errors },
  } = useForm<AddReimbursementFormData>({
    resolver: zodResolver(addReimbursementSchema),
    defaultValues: {
      title: '',
      category: '',
      expense_description: '',
      expense_date: getLocalTodayIso(),
      amount: '',
    },
  });

  useEffect(() => {
    if (isOpen) {
      if (editingReimbursement) {
        reset({
          title: editingReimbursement.title,
          category: editingReimbursement.category ?? '',
          expense_description: editingReimbursement.expense_description ?? '',
          expense_date: editingReimbursement.expense_date?.split('T')[0] ?? '',
          amount: String(editingReimbursement.amount),
        });
        setUploadedFiles(
          editingReimbursement.attachments.map((a) => ({
            documentId: a.document_id,
            name: a.original_name ?? a.document_id,
            size: 0,
          })),
        );
      } else {
        reset({
          title: '',
          category: '',
          expense_description: '',
          expense_date: getLocalTodayIso(),
          amount: '',
        });
        setUploadedFiles([]);
      }
      setAttachmentError('');
    }
  }, [isOpen, editingReimbursement, reset]);

  const uploadFiles = async (files: File[]) => {
    if (!files.length) return;

    const allowed = ['application/pdf', 'image/jpeg', 'image/png'];
    const valid = files.filter((f) => allowed.includes(f.type) && f.size <= 10 * 1024 * 1024);

    if (valid.length !== files.length) {
      setAttachmentError('Only PDF, JPG, PNG files under 10 MB are allowed.');
      return;
    }

    setAttachmentError('');
    setUploadingCount((c) => c + valid.length);

    await Promise.all(
      valid.map(async (file) => {
        try {
          const currentUserId = getAuthUser()?.id;
          const urlRes = await uploadDocumentUrl({
            folderType: 'REIMBURSEMENT_DOCUMENT',
            originalName: file.name,
            mimeType: file.type,
            size: file.size,
            ...(currentUserId ? { employeeId: currentUserId } : {}),
          });
          await uploadDocumentData(urlRes.data.documentId, file);
          setUploadedFiles((prev) => [
            ...prev,
            { documentId: urlRes.data.documentId, name: file.name, size: file.size },
          ]);
        } catch {
          setAttachmentError('Failed to upload one or more files. Please try again.');
        } finally {
          setUploadingCount((c) => c - 1);
        }
      }),
    );
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    await uploadFiles(Array.from(e.target.files ?? []));
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    void uploadFiles(Array.from(e.dataTransfer.files ?? []));
  };

  const removeFile = (documentId: string) => {
    setUploadedFiles((prev) => prev.filter((f) => f.documentId !== documentId));
  };

  const selectedCategory = watch('category') ?? '';

  /** Picking a category fills in a title, unless the employee already typed their own. */
  const pickCategory = (category: ReimbursementCategory | '') => {
    setValue('category', category, { shouldDirty: true });
    const title = getValues('title').trim();
    if (!title || SUGGESTED_TITLES.has(title)) {
      const suggested = category ? REIMBURSEMENT_CATEGORY_TITLES[category] : '';
      setValue('title', suggested, { shouldDirty: true, shouldValidate: !!suggested });
    }
  };

  const onSubmit: SubmitHandler<AddReimbursementFormData> = async (data) => {
    if (uploadedFiles.length === 0) {
      setAttachmentError('Add at least one receipt.');
      return;
    }

    try {
      if (isEditing && editingReimbursement) {
        const existingIds = editingReimbursement.attachments.map((a) => a.document_id);
        const currentIds = uploadedFiles.map((f) => f.documentId);
        const addIds = currentIds.filter((id) => !existingIds.includes(id));
        const removeIds = existingIds.filter((id) => !currentIds.includes(id));

        await updateReimbursement({
          id: editingReimbursement.id,
          data: {
            title: data.title,
            expense_description: data.expense_description,
            category: (data.category as ReimbursementCategory) || null,
            expense_date: data.expense_date,
            amount: Number(data.amount),
            add_document_ids: addIds,
            remove_document_ids: removeIds,
            version: editingReimbursement.version,
          },
        });
      } else {
        await createReimbursement({
          title: data.title,
          expense_description: data.expense_description,
          ...(data.category ? { category: data.category as ReimbursementCategory } : {}),
          expense_date: data.expense_date,
          amount: Number(data.amount),
          document_ids: uploadedFiles.map((f) => f.documentId),
        });
      }

      onClose();
    } catch {
      // Mutation hook shows error toast; keep modal open
    }
  };

  return (
    <Dialog
      title={isEditing ? 'Edit reimbursement' : 'Add reimbursement'}
      open={isOpen}
      onClose={onClose}
      maxWidth="560px"
      position="right"
      actions={
        <div className={styles.footer}>
          <Button variant="secondary" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleSubmit(onSubmit)}
            disabled={isSaving || uploadingCount > 0}
          >
            {isSaving ? 'Saving...' : isEditing ? 'Save changes' : 'Submit claim'}
          </Button>
        </div>
      }
    >
      <div className={styles.form}>
        <div>
          <span className={styles.attachmentsLabel} id="claim-category-label">
            Category (optional)
          </span>
          <div
            className={styles.categoryChips}
            role="radiogroup"
            aria-labelledby="claim-category-label"
          >
            {CATEGORIES.map((c) => {
              const selected = selectedCategory === c;
              return (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  className={`${styles.categoryChip} ${selected ? styles.categoryChipActive : ''}`}
                  onClick={() => pickCategory(selected ? '' : c)}
                >
                  {REIMBURSEMENT_CATEGORY_LABELS[c]}
                </button>
              );
            })}
          </div>
        </div>

        <Input
          label="Title"
          required
          placeholder="e.g. Client dinner"
          error={errors.title?.message}
          {...register('title')}
        />

        <div className={styles.row}>
          <Controller
            name="expense_date"
            control={control}
            render={({ field }) => (
              <DatePicker
                label="Date"
                required
                value={field.value}
                onChange={field.onChange}
                error={errors.expense_date?.message}
              />
            )}
          />
          <Input
            label="Amount (₹)"
            required
            type="number"
            placeholder="e.g. 2500"
            error={errors.amount?.message}
            {...register('amount')}
          />
        </div>

        <TextArea
          label="Description (optional)"
          placeholder="What was this expense for?"
          rows={3}
          {...register('expense_description')}
        />

        <div>
          <span className={styles.attachmentsLabel}>
            Receipts <span className={styles.required}>*</span>
          </span>

          <div
            className={`${styles.uploadArea} ${isDragging ? styles.dragging : ''}`}
            role="button"
            tabIndex={0}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
          >
            <Upload size={20} className={styles.uploadIcon} />
            <span className={styles.uploadLabel}>Drag receipts here or click to upload</span>
            <span className={styles.uploadHint}>PDF, JPG, PNG · max 10 MB</span>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png"
            multiple
            hidden
            onChange={handleFileChange}
          />

          {attachmentError && <p className={styles.errorText}>{attachmentError}</p>}

          {uploadingCount > 0 && (
            <div className={styles.uploadingFile}>
              <Loader2 size={14} className={styles.spin} />
              Uploading {uploadingCount} file{uploadingCount > 1 ? 's' : ''}...
            </div>
          )}

          {uploadedFiles.length > 0 && (
            <div className={styles.fileList}>
              {uploadedFiles.map((f) => (
                <div key={f.documentId} className={styles.fileItem}>
                  <FileText size={14} className={styles.fileIcon} aria-hidden />
                  <span className={styles.fileName}>{f.name}</span>
                  {f.size > 0 && <span className={styles.fileSize}>{formatFileSize(f.size)}</span>}
                  <button
                    type="button"
                    className={styles.removeFile}
                    aria-label={`Remove ${f.name}`}
                    onClick={() => removeFile(f.documentId)}
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Dialog>
  );
};
