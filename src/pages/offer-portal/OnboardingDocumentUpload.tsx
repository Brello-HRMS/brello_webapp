import { useState } from 'react';
import { UploadCloud, CheckCircle, Loader2 } from 'lucide-react';

import { uploadOnboardingDocument } from '../../features/offer-management/api/offerPortal.api';
import { showToast } from '../../features/ToastFeature/ShowToast';
import { validateFileUpload } from '../../utils/validation';

import styles from './OfferPortalPage.module.scss';

interface Props {
  token: string;
  requiredDocuments: Array<{ name: string; is_required: boolean; description?: string }>;
  uploadedDocuments: Array<{ name: string; url: string; uploaded_at: string }>;
  refetchPortal: () => void;
}

export const OnboardingDocumentUpload = ({
  token,
  requiredDocuments,
  uploadedDocuments,
  refetchPortal,
}: Props) => {
  const [uploadingName, setUploadingName] = useState<string | null>(null);

  const handleUpload = async (docName: string, file: File) => {
    const fileError = validateFileUpload(file, {
      maxSizeBytes: 10 * 1024 * 1024,
      allowedMimePrefixes: ['image/'],
      allowedExactMimes: ['application/pdf'],
      label: docName,
    });
    if (fileError) {
      showToast(fileError, 'error');
      return;
    }
    setUploadingName(docName);
    try {
      await uploadOnboardingDocument(token, docName, file);
      showToast('Document uploaded successfully', 'success');
      // Wait a moment then refetch so it appears in the uploaded list
      setTimeout(refetchPortal, 500);
    } catch {
      showToast('Upload failed. Please try again.', 'error');
    } finally {
      setUploadingName(null);
    }
  };

  const hasUploaded = (name: string) => uploadedDocuments.some((doc) => doc.name === name);

  return (
    <div className={styles.uploadSection}>
      <h3 className={styles.uploadTitle}>Pre-Onboarding Documents</h3>
      <p className={styles.uploadHint}>
        Please upload the required documents to complete your onboarding process.
      </p>

      <div className={styles.uploadList}>
        {requiredDocuments.map((reqDoc) => {
          const isUploaded = hasUploaded(reqDoc.name);
          const isUploading = uploadingName === reqDoc.name;

          return (
            <div key={reqDoc.name} className={styles.uploadRow}>
              <div>
                <div className={styles.uploadName}>
                  {reqDoc.name}{' '}
                  {reqDoc.is_required && <span className={styles.requiredMark}>*</span>}
                </div>
                {reqDoc.description && (
                  <div className={styles.uploadDescription}>{reqDoc.description}</div>
                )}
              </div>

              <div>
                {isUploaded ? (
                  <div className={styles.uploadedState}>
                    <CheckCircle size={18} /> Uploaded
                  </div>
                ) : (
                  <label
                    className={`${styles.btn} ${styles.btnPrimary} ${styles.uploadBtn} ${
                      isUploading ? styles.uploadBtnBusy : ''
                    }`}
                  >
                    {isUploading ? (
                      <Loader2 size={16} className={styles.spinner} />
                    ) : (
                      <UploadCloud size={16} />
                    )}
                    {isUploading ? 'Uploading...' : 'Choose File'}
                    <input
                      type="file"
                      accept="application/pdf,image/*"
                      style={{ display: 'none' }}
                      disabled={isUploading}
                      onChange={(e) => {
                        const selected = e.target.files?.[0];
                        e.target.value = '';
                        if (selected) handleUpload(reqDoc.name, selected);
                      }}
                    />
                  </label>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {requiredDocuments.length === 0 && (
        <div className={styles.uploadEmpty}>No specific documents requested.</div>
      )}
    </div>
  );
};
