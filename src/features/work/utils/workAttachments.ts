import {
  getDocumentSignedUrl,
  uploadDocumentData,
  uploadDocumentUrl,
} from '../../../api/documents';
import { getEnterpriseId, getOrganizationId } from '../../../utils/authUtils';
import { resolveAssetUrl } from '../../../utils/assetUrl';

import type { WorkTaskAttachment } from '../types/workTypes';

/** Attachments uploaded through the document service are stored as `doc:<documentId>` */
const DOC_PREFIX = 'doc:';

/** Matches the document service limit (GenerateUploadUrlDto @Max) */
export const MAX_ATTACHMENT_BYTES = 50 * 1024 * 1024;

export const isDocumentAttachment = (attachment: Pick<WorkTaskAttachment, 'file_url'>) =>
  attachment.file_url.startsWith(DOC_PREFIX);

/** Uploads a file to S3 via the document service and returns the attachment URL to store */
export const uploadWorkAttachmentFile = async (file: File): Promise<string> => {
  const res = await uploadDocumentUrl({
    folderType: 'ORGANIZATION_DOCUMENT',
    originalName: file.name,
    mimeType: file.type || 'application/octet-stream',
    size: file.size,
    enterpriseId: getEnterpriseId(),
    organizationId: getOrganizationId(),
  });
  const documentId = res?.data?.documentId;
  if (!documentId) throw new Error('Upload could not be started.');
  await uploadDocumentData(documentId, file);
  return `${DOC_PREFIX}${documentId}`;
};

/** Resolves an attachment to a URL the browser can open (signed URL for uploaded files) */
export const resolveAttachmentUrl = async (
  attachment: WorkTaskAttachment,
): Promise<string | null> => {
  if (!isDocumentAttachment(attachment)) return attachment.file_url;
  const documentId = attachment.file_url.slice(DOC_PREFIX.length);
  const res: unknown = await getDocumentSignedUrl(documentId);
  const r = res as { data?: { url?: unknown }; url?: unknown } | null;
  const raw = r?.data?.url ?? r?.url;
  return resolveAssetUrl(typeof raw === 'string' ? raw : null);
};

export const formatBytes = (bytes: number | null | undefined): string => {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};
