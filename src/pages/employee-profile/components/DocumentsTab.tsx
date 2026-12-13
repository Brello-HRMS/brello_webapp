import React, { useRef, useState } from 'react';
import { Download, Trash2, Upload } from 'lucide-react';

import { Button } from '../../../components/common/Button/Button';
import { deleteMyDocument, linkMyDocuments } from '../../../features/employee/api/employee';
import { uploadDocumentData, uploadDocumentUrl } from '../../../api/documents';
import { showToast } from '../../../features/ToastFeature/ShowToast';
import { resolveAssetUrl } from '../../../utils/assetUrl';
import { validateFileUpload } from '../../../utils/validation';

import { formatFileSize, getErrMsg, type ProfileDetail } from './profileHelpers';

const DOC_CATEGORY_OPTIONS = ['AADHAAR', 'PAN', 'OFFER_LETTER', 'OTHER'];

interface DocumentsTabProps {
  detail: ProfileDetail;
  refreshProfile: () => Promise<void>;
  styles: Record<string, string>;
}

/**
 * Handles uploading, viewing, and deleting personal employee documents.
 */
export const DocumentsTab: React.FC<DocumentsTabProps> = ({ detail, refreshProfile, styles }) => {
  const docInputRef = useRef<HTMLInputElement | null>(null);
  const [docCategory, setDocCategory] = useState('OTHER');
  const [docName, setDocName] = useState('');
  const [uploadingDoc, setUploadingDoc] = useState(false);

  const handleUploadDocument = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const fileError = validateFileUpload(file, {
      maxSizeBytes: 10 * 1024 * 1024,
      label: 'Document',
    });
    if (fileError) {
      showToast(fileError, 'error');
      return;
    }
    try {
      setUploadingDoc(true);
      const urlRes = await uploadDocumentUrl({
        folderType: 'EMPLOYEE_DOCUMENT',
        originalName: file.name,
        mimeType: file.type || 'application/octet-stream',
        size: file.size,
      });
      const documentId = urlRes.data.documentId;
      await uploadDocumentData(documentId, file);
      await linkMyDocuments({
        documents: [
          {
            name: docName.trim() || file.name,
            docId: documentId,
            category: docCategory,
          },
        ],
      });
      setDocName('');
      await refreshProfile();
      showToast('Document uploaded', 'success');
    } catch (err) {
      showToast(getErrMsg(err, 'Failed to upload document'), 'error');
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleDeleteDocument = async (docId: string) => {
    try {
      await deleteMyDocument(docId);
      await refreshProfile();
      showToast('Document removed', 'success');
    } catch (err) {
      showToast(getErrMsg(err, 'Failed to remove document'), 'error');
    }
  };

  return (
    <div className={styles.sectionStack}>
      <div className={styles.card}>
        <div className={styles.cardHeader}>
          <h3>Upload Document</h3>
        </div>
        <div className={styles.grid}>
          <div className={styles.field}>
            <label htmlFor="doc-name">Document Name (Optional)</label>
            <input
              id="doc-name"
              value={docName}
              placeholder="e.g. Aadhaar Card"
              onChange={(e) => setDocName(e.target.value)}
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="doc-category">Category</label>
            <select
              id="doc-category"
              value={docCategory}
              onChange={(e) => setDocCategory(e.target.value)}
            >
              {DOC_CATEGORY_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className={styles.actions} style={{ alignSelf: 'end' }}>
            <input
              ref={docInputRef}
              type="file"
              style={{ display: 'none' }}
              onChange={handleUploadDocument}
            />
            <Button
              variant="primary"
              disabled={uploadingDoc}
              onClick={() => docInputRef.current?.click()}
            >
              <Upload size={16} />
              <span>{uploadingDoc ? 'Uploading...' : 'Select File to Upload'}</span>
            </Button>
          </div>
        </div>
      </div>

      <div className={styles.card}>
        <div className={styles.cardHeader}>
          <h3>My Documents</h3>
        </div>
        {detail.documents?.length > 0 ? (
          <div className={styles.list}>
            {detail.documents.map((doc) => {
              const fileUrl = resolveAssetUrl(doc.url);
              return (
                <div key={doc.id} className={styles.listItem}>
                  <div className={styles.listMain}>
                    <strong>{doc.name}</strong>
                    <span>
                      {doc.category} &middot; {formatFileSize(doc.size)}
                    </span>
                  </div>
                  <div className={styles.actions}>
                    {fileUrl && (
                      <a
                        href={fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        style={{ textDecoration: 'none' }}
                      >
                        <Button variant="outline">
                          <Download size={14} />
                          <span>View</span>
                        </Button>
                      </a>
                    )}
                    <Button variant="outline" onClick={() => handleDeleteDocument(doc.id)}>
                      <Trash2 size={14} />
                      <span>Delete</span>
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p style={{ margin: 0, fontSize: 13, color: '#6b7280' }}>No documents uploaded yet.</p>
        )}
      </div>
    </div>
  );
};
