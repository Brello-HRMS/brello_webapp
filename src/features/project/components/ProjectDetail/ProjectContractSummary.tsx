import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { FileText, Download, Loader2, Upload } from 'lucide-react';

import { Button } from '../../../../components/common';
import { useUploadDocumentData, useUploadDocumentUrl } from '../../../../hooks/useDocuments';
import { getEnterpriseId, getOrganizationId } from '../../../../utils/authUtils';
import { validateFileUpload } from '../../../../utils/validation';
import { showToast } from '../../../ToastFeature/ShowToast';
import { uploadProjectContract } from '../../api/projectApi';
import { useProjectContracts } from '../../hooks/useProjectContracts';

import styles from './ProjectContractSummary.module.scss';

import type { Project } from '../../types/projectType';

interface ProjectContractSummaryProps {
  project: Project;
  /** Show "Upload contract" when the viewer can edit the project. */
  canEdit?: boolean;
}

export const ProjectContractSummary = ({ project, canEdit }: ProjectContractSummaryProps) => {
  const { data: contractsRes, isLoading } = useProjectContracts(project.id);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const queryClient = useQueryClient();
  const { mutateAsync: getUploadUrl } = useUploadDocumentUrl();
  const { mutateAsync: uploadFile } = useUploadDocumentData();

  const handleFiles = async (files: FileList | null) => {
    const list = Array.from(files ?? []);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (list.length === 0) return;
    for (const file of list) {
      const err = validateFileUpload(file, {
        maxSizeBytes: 10 * 1024 * 1024,
        label: 'Contract file',
      });
      if (err) {
        showToast(err, 'error');
        return;
      }
    }
    setIsUploading(true);
    try {
      for (const file of list) {
        const urlRes = await getUploadUrl({
          folderType: 'ORGANIZATION_DOCUMENT',
          originalName: file.name,
          mimeType: file.type || 'application/octet-stream',
          size: file.size,
          enterpriseId: getEnterpriseId(),
          organizationId: getOrganizationId(),
        });
        const documentId = urlRes?.data?.documentId;
        if (!documentId) throw new Error('No document id');
        await uploadFile({ documentId, file });
        await uploadProjectContract(project.id, { documentId });
      }
      showToast(list.length === 1 ? 'Contract uploaded' : 'Contracts uploaded', 'success');
      queryClient.invalidateQueries({ queryKey: ['project-contracts', project.id] });
    } catch {
      showToast('Could not upload the contract. Try again.', 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const contracts = contractsRes?.data || [];

  return (
    <div className={styles.card}>
      <div className={styles.cardHeader}>
        <h3>
          <FileText size={18} className={styles.icon} />
          Contracts
        </h3>
        {canEdit && (
          <>
            <Button
              variant="secondary"
              onClick={() => fileInputRef.current?.click()}
              isLoading={isUploading}
            >
              <Upload size={16} /> Upload contract
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              hidden
              accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.png,.jpg,.jpeg"
              onChange={(e) => handleFiles(e.target.files)}
            />
          </>
        )}
      </div>
      {isLoading ? (
        <div className={styles.loading}>
          <Loader2 size={24} className={styles.spinner} />
          <span>Loading contracts...</span>
        </div>
      ) : (
        <div className={styles.filesList}>
          {contracts.length > 0 ? (
            contracts.map((file) => (
              <div key={file.id} className={styles.fileItem}>
                <div className={styles.fileInfo}>
                  <FileText size={16} color="var(--color-primary)" />
                  <span>{file.file_name}</span>
                </div>
                <a
                  className={styles.fileAction}
                  href={file.file_url}
                  target="_blank"
                  rel="noreferrer"
                  title="Download"
                  aria-label={`Download ${file.file_name}`}
                >
                  <Download size={16} />
                </a>
              </div>
            ))
          ) : (
            <div className={styles.fileItem}>
              <div className={styles.fileInfo}>
                <FileText size={16} color="var(--color-gray-400)" />
                <span>No contract files uploaded.</span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
