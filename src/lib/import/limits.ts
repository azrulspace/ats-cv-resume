/** Import limits (decision D5). */
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_PAGES = 10;
/** Original files are deleted when processing ends; the sweeper removes any left after this. */
export const ORIGINAL_MAX_AGE_MINUTES = 60;
/** A job that hasn't progressed for this long is treated as abandoned. */
export const STALE_JOB_MINUTES = 15;
/** Per-user limit, to protect the AI budget. */
export const MAX_IMPORTS_PER_HOUR = 10;
/** Below this many characters per page a PDF is treated as scanned (image only). */
export const SCANNED_CHARS_PER_PAGE = 40;

export const BUCKET = 'resume-imports';

export type ImportFileType = 'pdf' | 'docx';

export const MIME_TYPES: Record<ImportFileType, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

/** File type from the name, for the first (client-side and metadata) check. */
export function typeFromName(name: string): ImportFileType | null {
  const ext = name.toLowerCase().split('.').pop();
  return ext === 'pdf' ? 'pdf' : ext === 'docx' ? 'docx' : null;
}

/**
 * File type from the file's first bytes. The name and browser MIME type can lie;
 * the content can't. DOCX is a ZIP that must contain word/document.xml.
 */
export function sniffType(bytes: Uint8Array): ImportFileType | null {
  const head = String.fromCharCode(...bytes.subarray(0, 5));
  if (head === '%PDF-') return 'pdf';
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
  if (isZip) {
    // Look for the entry name in the ZIP's local/central headers (ASCII, uncompressed names).
    const text = new TextDecoder('latin1').decode(bytes);
    if (text.includes('word/document.xml')) return 'docx';
  }
  return null;
}

export type ImportErrorCode =
  | 'unsupported_type' | 'too_large' | 'too_many_pages' | 'empty_file' | 'encrypted' | 'malformed'
  | 'no_text' | 'scanned_needs_ai' | 'ocr_unavailable' | 'ocr_failed' | 'ai_failed' | 'nothing_found'
  | 'upload_missing' | 'create_failed' | 'timed_out' | 'rate_limited' | 'not_set_up' | 'internal';

/** Messages shown to the user. No file content is ever included. */
export const ERROR_MESSAGES: Record<ImportErrorCode, string> = {
  unsupported_type: 'This file type isn’t supported. Upload a PDF or Word (.docx) file.',
  too_large: 'The file is larger than 10 MB. Save a smaller copy and try again.',
  too_many_pages: 'The file has more than 10 pages. Upload your resume only (10 pages or fewer).',
  empty_file: 'The file is empty.',
  encrypted: 'The PDF is password-protected. Remove the password, save it again and upload the new copy.',
  malformed: 'The file is damaged or not a real PDF/DOCX. Open it, save it again and upload the new copy.',
  no_text: 'We couldn’t find any text in this file.',
  scanned_needs_ai: 'This PDF is a scanned image. Reading scanned files needs AI reading: tick “Use AI to read my resume” and try again, or upload a PDF with selectable text or a DOCX.',
  ocr_unavailable: 'Reading scanned PDFs isn’t available right now. Upload a PDF with selectable text or a DOCX.',
  ocr_failed: 'We couldn’t read the text in this scanned PDF. Try a clearer scan, a text PDF or a DOCX.',
  ai_failed: 'AI reading failed.',
  nothing_found: 'We couldn’t recognise any resume information in this file. You can start from scratch instead.',
  upload_missing: 'The upload didn’t finish. Please try again.',
  create_failed: 'We couldn’t create the resume. Please try again.',
  timed_out: 'The import took too long and was stopped. Please try again.',
  rate_limited: 'You’ve started many imports in the last hour. Please wait a while and try again.',
  not_set_up: 'Import isn’t set up on this server yet (its database update hasn’t been applied). Please try again later or start from scratch.',
  internal: 'Something went wrong. Please try again.',
};

export class ImportError extends Error {
  constructor(public code: ImportErrorCode, message?: string) {
    super(message ?? ERROR_MESSAGES[code]);
  }
}

export type ImportStep = 'upload' | 'validating' | 'extracting' | 'ocr' | 'analyzing' | 'creating';

/**
 * The step each server error belongs to, so the progress list marks the right one.
 * Errors not listed (timeouts, internal errors) can happen anywhere.
 */
export const FAILED_STEP: Partial<Record<ImportErrorCode, ImportStep>> = {
  upload_missing: 'upload',
  empty_file: 'validating',
  too_large: 'validating',
  unsupported_type: 'validating',
  malformed: 'validating',
  encrypted: 'extracting',
  too_many_pages: 'extracting',
  no_text: 'extracting',
  scanned_needs_ai: 'extracting',
  ocr_unavailable: 'extracting',
  ocr_failed: 'ocr',
  ai_failed: 'analyzing',
  nothing_found: 'analyzing',
  create_failed: 'creating',
};
