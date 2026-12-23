import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useForm, useWatch, Controller, type SubmitHandler } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ImagePlus, X, FileVideo } from 'lucide-react';
import { toast } from 'react-toastify';

import { Dialog } from '../../../../components/common/Dialog/Dialog';
import { Input } from '../../../../components/ui/Input/Input';
import { TextArea } from '../../../../components/ui/TextArea/TextArea';
import { Button } from '../../../../components/common/Button/Button';
import { Select, type SelectOption } from '../../../../components/common/Select/Select';
import { submitFeedbackSchema, type SubmitFeedbackFormData } from '../../validation/feedbackSchema';
import { useCreateFeedbackTicket } from '../../hooks/useFeedback';
import { FeedbackType, FeedbackCategory } from '../../enums/feedback.enum';
import { uploadDocumentUrl, uploadDocumentData } from '../../../../api/documents';
import { describeBrowser } from '../../utils/describeBrowser';

import styles from './SubmitFeedbackModal.module.scss';

const FEEDBACK_CATEGORY_OPTIONS: SelectOption[] = [
  { value: FeedbackCategory.FEATURE_REQUEST, label: 'Feature request' },
  { value: FeedbackCategory.SUGGESTION, label: 'Suggestion' },
  { value: FeedbackCategory.PRAISE, label: 'Praise' },
];

const ISSUE_CATEGORY_OPTIONS: SelectOption[] = [
  { value: FeedbackCategory.BUG, label: 'Something is broken' },
  { value: FeedbackCategory.UI_UX, label: 'Hard to use or looks wrong' },
  { value: FeedbackCategory.PERFORMANCE, label: 'Slow' },
  { value: FeedbackCategory.DATA_ISSUE, label: 'Wrong data' },
];

const TYPE_CHOICES: { value: FeedbackType; label: string; hint: string }[] = [
  {
    value: FeedbackType.ISSUE_REPORT,
    label: 'Report a problem',
    hint: 'Something is broken, slow or wrong',
  },
  { value: FeedbackType.FEEDBACK, label: 'Share an idea', hint: 'Requests, suggestions, praise' },
];

const defaultCategory = (type: FeedbackType) =>
  type === FeedbackType.FEEDBACK ? FeedbackCategory.FEATURE_REQUEST : FeedbackCategory.BUG;

/** First path segment ("/leave/me" -> "leave"), used as the affected area. */
const moduleFromPath = (path?: string) => path?.split('?')[0].split('/').filter(Boolean)[0];

const ACCEPT_TYPES =
  'image/png,image/jpeg,image/webp,image/gif,video/mp4,video/quicktime,video/webm';
const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const MAX_VIDEO_SIZE = 50 * 1024 * 1024;

interface UploadedFile {
  documentId: string;
  name: string;
  mimeType: string;
  previewUrl?: string;
  uploading: boolean;
  error?: string;
}

interface SubmitFeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultType?: FeedbackType;
  /** Page the person was on when they asked for help (attached to the request). */
  sourcePath?: string;
}

export const SubmitFeedbackModal: React.FC<SubmitFeedbackModalProps> = ({
  isOpen,
  onClose,
  defaultType,
  sourcePath,
}) => {
  const { createTicket, isCreating } = useCreateFeedbackTicket();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);

  const initialType = defaultType ?? FeedbackType.ISSUE_REPORT;
  const [includeContext, setIncludeContext] = useState(true);
  const browser = useMemo(() => describeBrowser(), []);

  const {
    register,
    handleSubmit,
    control,
    reset,
    setValue,
    formState: { errors },
  } = useForm<SubmitFeedbackFormData>({
    resolver: zodResolver(submitFeedbackSchema),
    defaultValues: {
      type: initialType,
      category: defaultCategory(initialType),
      title: '',
      ticket_description: '',
    },
  });

  const activeType = useWatch({ control, name: 'type' });
  const isIssue = activeType === FeedbackType.ISSUE_REPORT;
  const categoryOptions = isIssue ? ISSUE_CATEGORY_OPTIONS : FEEDBACK_CATEGORY_OPTIONS;

  useEffect(() => {
    if (!isOpen) return;
    const id = setTimeout(() => {
      reset({
        type: initialType,
        category: defaultCategory(initialType),
        title: '',
        ticket_description: '',
      });
      setUploadedFiles([]);
      setIncludeContext(true);
    }, 0);
    return () => clearTimeout(id);
  }, [isOpen, initialType, reset]);

  const chooseType = (type: FeedbackType) => {
    if (type === activeType) return;
    setValue('type', type);
    setValue('category', defaultCategory(type), { shouldValidate: false });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';

    for (const file of files) {
      const isVideo = file.type.startsWith('video/');
      const maxSize = isVideo ? MAX_VIDEO_SIZE : MAX_IMAGE_SIZE;
      if (file.size > maxSize) {
        toast.error(`"${file.name}" exceeds the ${isVideo ? '50 MB' : '10 MB'} size limit.`);
        continue;
      }

      const tempId = crypto.randomUUID();
      const previewUrl = file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined;

      setUploadedFiles((prev) => [
        ...prev,
        { documentId: tempId, name: file.name, mimeType: file.type, previewUrl, uploading: true },
      ]);

      try {
        const { data } = await uploadDocumentUrl({
          folderType: 'FEEDBACK_ATTACHMENT',
          originalName: file.name,
          mimeType: file.type,
          size: file.size,
        });
        await uploadDocumentData(data.documentId, file);
        setUploadedFiles((prev) =>
          prev.map((f) =>
            f.documentId === tempId ? { ...f, documentId: data.documentId, uploading: false } : f,
          ),
        );
      } catch {
        setUploadedFiles((prev) =>
          prev.map((f) =>
            f.documentId === tempId ? { ...f, uploading: false, error: 'Upload failed' } : f,
          ),
        );
      }
    }
  };

  const removeFile = (documentId: string) => {
    setUploadedFiles((prev) => {
      const file = prev.find((f) => f.documentId === documentId);
      if (file?.previewUrl) URL.revokeObjectURL(file.previewUrl);
      return prev.filter((f) => f.documentId !== documentId);
    });
  };

  const onSubmit: SubmitHandler<SubmitFeedbackFormData> = async (data) => {
    if (uploadedFiles.some((f) => f.uploading)) {
      toast.error('Wait for the attachments to finish uploading.');
      return;
    }
    if (uploadedFiles.some((f) => f.error)) {
      toast.error('Remove the attachments that failed to upload, then try again.');
      return;
    }

    const completedAttachments = uploadedFiles
      .filter((f) => !f.uploading && !f.error)
      .map((f) => ({ document_id: f.documentId, name: f.name, mime_type: f.mimeType }));

    try {
      const context = includeContext
        ? `\n\n---\n${sourcePath ? `Page: ${sourcePath}\n` : ''}Browser: ${browser}`
        : '';
      const affectedModule = includeContext ? moduleFromPath(sourcePath) : undefined;
      await createTicket({
        type: data.type,
        category: data.category,
        title: data.title,
        ticket_description: `${data.ticket_description}${context}`,
        ...(affectedModule ? { affected_module: affectedModule } : {}),
        attachments: completedAttachments.length ? completedAttachments : undefined,
      });
      onClose();
    } catch {
      // Hook renders error toast; keep modal open
    }
  };

  const isUploading = uploadedFiles.some((f) => f.uploading);

  return (
    <Dialog
      title="New request"
      open={isOpen}
      onClose={onClose}
      maxWidth="520px"
      position="right"
      actions={
        <div className={styles.footer}>
          <Button variant="secondary" onClick={onClose} disabled={isCreating || isUploading}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleSubmit(onSubmit)}
            isLoading={isCreating}
            disabled={isUploading}
          >
            Send request
          </Button>
        </div>
      }
    >
      <div className={styles.form}>
        <div className={styles.typePicker} role="radiogroup" aria-label="What do you need?">
          {TYPE_CHOICES.map((choice) => (
            <button
              key={choice.value}
              type="button"
              role="radio"
              aria-checked={activeType === choice.value}
              className={`${styles.typeOption} ${activeType === choice.value ? styles.typeOptionActive : ''}`}
              onClick={() => chooseType(choice.value)}
            >
              <span className={styles.typeLabel}>{choice.label}</span>
              <span className={styles.typeHint}>{choice.hint}</span>
            </button>
          ))}
        </div>

        <Controller
          name="category"
          control={control}
          render={({ field }) => (
            <Select
              label={isIssue ? 'What kind of problem?' : 'What kind of idea?'}
              required
              options={categoryOptions}
              value={field.value}
              onChange={(v) => field.onChange(v)}
              placeholder="Select category"
              error={errors.category?.message}
            />
          )}
        />

        <Input
          label="Title"
          required
          placeholder={
            isIssue ? 'e.g. Payslip download does nothing' : 'e.g. Let me export leave history'
          }
          error={errors.title?.message}
          {...register('title')}
        />

        <TextArea
          label="Details"
          required
          placeholder={
            isIssue
              ? 'What did you do, what did you expect, and what happened instead?'
              : 'What would you like and how would it help?'
          }
          rows={4}
          error={errors.ticket_description?.message}
          {...register('ticket_description')}
        />

        <div className={styles.uploadSection}>
          <label className={styles.label}>Screenshots or recordings (optional)</label>
          <div className={styles.uploadArea} onClick={() => fileInputRef.current?.click()}>
            <ImagePlus size={20} className={styles.uploadIcon} />
            <span className={styles.uploadText}>Add images or videos</span>
            <span className={styles.uploadHint}>PNG, JPG, GIF · MP4, MOV · Max 10 MB / 50 MB</span>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept={ACCEPT_TYPES}
            onChange={handleFileChange}
            className={styles.hiddenInput}
          />
          {uploadedFiles.length > 0 && (
            <div className={styles.fileList}>
              {uploadedFiles.map((file) => (
                <div key={file.documentId} className={styles.fileItem}>
                  {file.mimeType.startsWith('image/') && file.previewUrl ? (
                    <img src={file.previewUrl} alt={file.name} className={styles.fileThumb} />
                  ) : (
                    <div className={styles.fileThumbVideo}>
                      <FileVideo size={18} />
                    </div>
                  )}
                  <span className={`${styles.fileName} ${file.error ? styles.fileError : ''}`}>
                    {file.error ? 'Upload failed' : file.name}
                  </span>
                  {file.uploading && <span className={styles.uploadingDot} />}
                  <button
                    type="button"
                    className={styles.removeFile}
                    onClick={() => removeFile(file.documentId)}
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <label className={styles.contextToggle}>
          <input
            type="checkbox"
            checked={includeContext}
            onChange={(e) => setIncludeContext(e.target.checked)}
          />
          <span>
            {sourcePath ? 'Include the page I was on and my browser' : 'Include my browser details'}
            <span className={styles.contextHint}>
              {sourcePath ? `${sourcePath} · ` : ''}
              {browser}
            </span>
          </span>
        </label>
      </div>
    </Dialog>
  );
};
