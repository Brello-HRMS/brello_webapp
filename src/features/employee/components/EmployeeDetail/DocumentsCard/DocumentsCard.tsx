import React from 'react';
import { FileText, CreditCard, FileImage, File } from 'lucide-react';

import { resolveAssetUrl } from '../../../../../utils/assetUrl';

import styles from './DocumentsCard.module.scss';

import type { DocumentItem } from '../../../types/employeeType';

const formatDocSize = (bytes?: number | null): string | null => {
  if (bytes == null || !Number.isFinite(bytes) || bytes <= 0) return null;
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
};

interface DocumentsCardProps {
  documents: DocumentItem[];
}

const getCategoryIcon = (category: string) => {
  switch (category) {
    case 'AADHAAR':
      return <CreditCard size={18} />;
    case 'PAN':
      return <FileText size={18} />;
    case 'DRIVING_LICENCE':
    case 'PASSPORT':
      return <FileImage size={18} />;
    default:
      return <File size={18} />;
  }
};

const getCategoryColor = (category: string): string => {
  switch (category) {
    case 'AADHAAR':
      return styles.iconBlue;
    case 'PAN':
      return styles.iconGreen;
    default:
      return styles.iconPurple;
  }
};

export const DocumentsCard: React.FC<DocumentsCardProps> = ({ documents }) => {
  if (!documents || documents.length === 0) {
    return (
      <div className={styles.wrapper}>
        <h3 className={styles.sectionTitle}>Documents</h3>
        <p className={styles.empty}>No documents attached.</p>
      </div>
    );
  }

  return (
    <div className={styles.wrapper}>
      <h3 className={styles.sectionTitle}>Documents</h3>
      <div className={styles.list}>
        {documents.map((doc) => (
          <div key={doc.id} className={styles.item}>
            <div className={`${styles.iconWrapper} ${getCategoryColor(doc.category)}`}>
              {getCategoryIcon(doc.category)}
            </div>
            <div className={styles.info}>
              <span className={styles.docName}>{doc.name}</span>
              <span className={styles.docCategory}>
                {[doc.category, formatDocSize(doc.size)].filter(Boolean).join(' · ') || 'Document'}
              </span>
            </div>
            {(() => {
              const fileUrl = resolveAssetUrl(doc.url);
              return fileUrl ? (
                <a
                  href={fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.docCategory}
                  style={{ marginLeft: 'auto', textDecoration: 'underline', flexShrink: 0 }}
                >
                  View
                </a>
              ) : null;
            })()}
          </div>
        ))}
      </div>
    </div>
  );
};
