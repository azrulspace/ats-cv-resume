/** Import limits (decision D5). */
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_PAGES = 10;
/** A job that hasn't progressed for this long is treated as abandoned. */
export const STALE_JOB_MINUTES = 15;
/** A job waiting for the user's review is kept this long (its original file is already deleted). */
export const REVIEW_STALE_MINUTES = 60;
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
  | 'upload_missing' | 'create_failed' | 'timed_out' | 'rate_limited' | 'not_set_up' | 'internal'
  | 'ai_quota_exceeded' | 'ai_busy' | 'ai_limit' | 'cancelled';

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
  ai_quota_exceeded: 'You’ve used all AI readings for this month. Upload a PDF with selectable text or a DOCX, which basic reading can handle, or try again next month.',
  ai_busy: 'Another AI task is still running for your account. Wait for it to finish and try again.',
  ai_limit: 'AI reading has reached today’s limit. Please try again tomorrow, or upload a PDF with selectable text or a DOCX.',
  cancelled: 'Import cancelled. Nothing was saved.',
};

/**
 * Notes shown with the result (review step and editor banner). Stored as codes, so the
 * interface can show them in the user's language.
 */
export type ImportWarningCode =
  | 'grounding_removed' | 'ai_failed' | 'ai_not_set_up' | 'ai_declined' | 'ai_quota' | 'ai_busy' | 'ai_limit'
  | 'ocr_used' | 'no_name' | 'no_contact' | 'undated' | 'no_experience';

export interface ImportWarning { code: ImportWarningCode; count?: number }

export const WARNING_MESSAGES: Record<ImportWarningCode, (n: number) => string> = {
  grounding_removed: n => `We left out ${n} value${n > 1 ? 's' : ''} that we couldn’t find word for word in your file. Add anything that’s missing.`,
  ai_failed: () => 'AI reading wasn’t available, so we used basic reading. Some details may be in the wrong place or missing.',
  ai_not_set_up: () => 'AI reading isn’t available, so we used basic reading. Some details may be in the wrong place or missing.',
  ai_declined: () => 'You chose not to use AI reading, so we used basic reading. Some details may be in the wrong place or missing.',
  ai_quota: () => 'You’ve used all AI readings for this month, so we used basic reading. Some details may be in the wrong place or missing.',
  ai_busy: () => 'Another AI task was running, so we used basic reading. Some details may be in the wrong place or missing.',
  ai_limit: () => 'AI reading reached today’s limit, so we used basic reading. Some details may be in the wrong place or missing.',
  ocr_used: () => 'Your file was a scanned image, so its text was read with OCR. Check names, numbers and spelling.',
  no_name: () => 'We couldn’t find your name. Add it in Personal Information.',
  no_contact: () => 'We couldn’t find an email or phone number. Add them in Personal Information.',
  undated: n => `${n} entr${n > 1 ? 'ies have' : 'y has'} no dates. Add them if they were in your file.`,
  no_experience: () => 'We didn’t find any work experience. If your file has some, add it in Work Experience.',
};

/** Text of a stored warning in English (older jobs stored plain English text). */
export function warningText(w: ImportWarning | string): string {
  if (typeof w === 'string') return w;
  return WARNING_MESSAGES[w.code]?.(w.count ?? 1) ?? '';
}

type PluralForms = { one: string; other: string };
/** Text of a stored warning in the user's language (messages from `t.importer.warnings`). */
export function localizedWarning(
  messages: Record<ImportWarningCode, string | PluralForms>,
  plural: (count: number, forms: PluralForms) => string,
  w: ImportWarning | string,
): string {
  if (typeof w === 'string') return w;
  const m = messages[w.code];
  if (!m) return '';
  return typeof m === 'string' ? m : plural(w.count ?? 1, m);
}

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
  ai_quota_exceeded: 'ocr',
  ai_busy: 'ocr',
  ai_limit: 'ocr',
};
