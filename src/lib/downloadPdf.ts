import type { MouseEvent } from 'react';
import type { DocumentItem } from '../types';

function extractNameFromUrl(url?: string): string {
  if (!url || url.startsWith('blob:') || url.startsWith('data:') || url.startsWith('idb://')) {
    return '';
  }
  try {
    const pathname = url.split('?')[0].split('#')[0];
    const lastSegment = decodeURIComponent(pathname.split('/').pop() || '');
    // Strip leading numeric timestamp prefix added during upload (e.g. "1734859200000_MyDoc.pdf")
    const withoutTimestamp = lastSegment.replace(/^\d{10,}_/, '');
    return withoutTimestamp.replace(/\.pdf$/i, '').trim();
  } catch {
    return '';
  }
}

function sanitizeFilenameBase(name: string): string {
  return name
    .replace(/\.pdf$/i, '')
    .replace(/[<>:"/\\|?*\x00-\x1F]+/g, '_')
    .replace(/\s+/g, ' ')
    .replace(/[. ]+$/g, '')
    .trim();
}

export function isDocumentFullySigned(doc: DocumentItem): boolean {
  return (
    doc.status === 'completed' ||
    (doc.signatories.length > 0 && doc.signatories.every((s) => s.status === 'signed'))
  );
}

/**
 * Builds the standardized download filename:
 * - Complete signatures: "eSigned_<Document Name>.pdf"
 * - Pending/partial signatures: "eSignedP_<Document Name>.pdf"
 */
export function getSignedPdfFilename(doc: DocumentItem): string {
  const prefix = isDocumentFullySigned(doc) ? 'eSigned_' : 'eSignedP_';
  const rawName =
    (doc.title || '').trim() ||
    extractNameFromUrl(doc.originalPdfUrl) ||
    (doc.referenceNumber || '').trim() ||
    'Document';
  const cleanBase = sanitizeFilenameBase(rawName) || 'Document';
  return `${prefix}${cleanBase}.pdf`;
}

/**
 * Downloads the PDF with the exact eSigned_/eSignedP_ filename even for cross-origin
 * URLs (such as Supabase Storage), where the HTML `download` attribute is otherwise ignored.
 */
export async function triggerSignedPdfDownload(
  e: MouseEvent<HTMLAnchorElement>,
  doc: DocumentItem,
  url: string
): Promise<void> {
  e.preventDefault();
  e.stopPropagation();

  const filename = getSignedPdfFilename(doc);

  const clickDownload = (href: string, targetBlank = false) => {
    const a = document.createElement('a');
    a.href = href;
    a.download = filename;
    if (targetBlank) {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    }
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  if (url.startsWith('blob:') || url.startsWith('data:')) {
    clickDownload(url);
    return;
  }

  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    const pdfBlob = blob.type === 'application/pdf' ? blob : new Blob([blob], { type: 'application/pdf' });
    const objectUrl = URL.createObjectURL(pdfBlob);
    clickDownload(objectUrl);
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
  } catch {
    clickDownload(url, true);
  }
}
