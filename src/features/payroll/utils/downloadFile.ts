import { apiClient } from '../../../lib/axios';
import { resolveAssetUrl } from '../../../utils/assetUrl';

const saveBlob = (blob: Blob, fileName: string) => {
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Give the browser a moment to start the download before releasing the blob.
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
};

/**
 * Downloads a file as `fileName`. API paths (`/api/v1/...`) are fetched with
 * the signed-in client; other URLs are fetched directly. If the file cannot be
 * fetched (for example a storage URL without CORS), it opens in a new tab.
 */
export const downloadFile = async (url: string, fileName: string): Promise<void> => {
  if (url.startsWith('/api/v1/')) {
    const res = await apiClient.get(url.replace(/^\/api\/v1/, ''), { responseType: 'blob' });
    const blob =
      res instanceof Blob
        ? res
        : new Blob([res as unknown as BlobPart], { type: 'application/pdf' });
    saveBlob(blob, fileName);
    return;
  }

  const resolved = resolveAssetUrl(url) ?? url;
  try {
    const res = await fetch(resolved);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    saveBlob(await res.blob(), fileName);
  } catch {
    window.open(resolved, '_blank', 'noopener,noreferrer');
  }
};

/** File name for a payslip PDF, e.g. "Payslip-June-2026-Asha-Rao.pdf". */
export const payslipFileName = (period: string, employeeName?: string): string =>
  `${['Payslip', period, employeeName].filter(Boolean).join(' ')}.pdf`.replace(/\s+/g, '-');
