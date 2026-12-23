/**
 * Saves a file under a readable name. Falls back to opening the URL in a new
 * tab when it can't be fetched as a blob (for example a storage URL without CORS).
 */
export const downloadFile = async (url: string, fileName: string): Promise<void> => {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Download failed (${res.status})`);
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
  } catch {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
};

export const invoiceFileName = (invoiceNumber?: string | null) =>
  `Invoice-${invoiceNumber || 'brello'}.pdf`;
