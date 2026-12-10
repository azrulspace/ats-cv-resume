import 'server-only';
import { getDocumentProxy } from 'unpdf';
import mammoth from 'mammoth';
import { inflateRawSync } from 'node:zlib';
import { ImportError, MAX_PAGES, SCANNED_CHARS_PER_PAGE } from './limits';

export interface ParsedDocument {
  text: string;
  pageCount: number;
  /** True when a PDF has (almost) no text layer: it needs OCR. */
  scanned: boolean;
}

/**
 * PDF text with line structure rebuilt from item positions
 * (items on the same baseline form a line; lines are read top to bottom).
 */
export async function parsePdf(bytes: Uint8Array): Promise<ParsedDocument> {
  let pdf;
  try {
    // pdf.js may detach the buffer it's given, so it gets a copy.
    pdf = await getDocumentProxy(new Uint8Array(bytes));
  } catch (e) {
    const name = (e as { name?: string })?.name;
    if (name === 'PasswordException') throw new ImportError('encrypted');
    throw new ImportError('malformed');
  }
  try {
    const pageCount = pdf.numPages;
    if (pageCount > MAX_PAGES) throw new ImportError('too_many_pages');

    const pages: string[] = [];
    for (let n = 1; n <= pageCount; n++) {
      const page = await pdf.getPage(n);
      const content = await page.getTextContent();
      const items: PdfItem[] = [];
      for (const it of content.items as { str?: string; transform?: number[]; height?: number; width?: number }[]) {
        if (!it.str || !it.transform || !it.str.trim()) continue;
        items.push({
          str: it.str, x: it.transform[4], y: it.transform[5], w: it.width ?? 0,
          h: it.height || Math.hypot(it.transform[2], it.transform[3]) || 10,
        });
      }
      pages.push(layoutLines(items).join('\n'));
    }

    const text = pages.join('\n').trim();
    const meaningful = text.replace(/[^\p{L}\p{N}]/gu, '').length;
    return { text, pageCount, scanned: meaningful < SCANNED_CHARS_PER_PAGE * pageCount };
  } finally {
    await pdf.cleanup().catch(() => {});
    await pdf.loadingTask?.destroy().catch(() => {});
  }
}

interface PdfItem { str: string; x: number; y: number; w: number; h: number }

/** A gap this wide (points) between two pieces of text on one line means a new column. */
const COLUMN_GAP = 24;
/** Text indented this far (points) past the left margin is a list item. */
const LIST_INDENT = 15;
/** A line ending this close (points) to the right margin was wrapped onto the next line. */
const WRAP_SLACK = 60;
const BULLET_START = /^[•●▪◦‣∙·\-–—*]/;

/**
 * Rebuilds lines from positioned text:
 * - items on one baseline form a line; a wide gap becomes " | " (e.g. a right-aligned date or city);
 * - indented, left-aligned lines become "• " list items (many PDFs draw the bullet as a shape, not text);
 * - a line that runs to the right margin and continues at the same indent on the next line
 *   (lowercase start, or a list item that didn't end a sentence) is joined back into one line.
 * Exported for tests.
 */
export function layoutLines(items: PdfItem[]): string[] {
  items.sort((a, b) => b.y - a.y || a.x - b.x);
  const rows: PdfItem[][] = [];
  for (const item of items) {
    const row = rows[rows.length - 1];
    if (row && Math.abs(row[0].y - item.y) <= Math.max(2, item.h * 0.5)) row.push(item);
    else rows.push([item]);
  }
  const lines = rows.map(row => {
    row.sort((a, b) => a.x - b.x);
    let text = '';
    let end = -Infinity;
    for (const it of row) {
      if (text) text += it.x - end > COLUMN_GAP ? ' | ' : ' ';
      text += it.str;
      end = Math.max(end, it.x + it.w);
    }
    return { text: text.replace(/\s+/g, ' ').trim(), left: row[0].x, right: end };
  }).filter(l => l.text && l.text !== '|');
  if (!lines.length) return [];

  const lefts = lines.map(l => l.left).sort((a, b) => a - b);
  const margin = lefts[Math.floor(lefts.length * 0.1)];
  const rightEdge = Math.max(...lines.map(l => l.right));

  const out: string[] = [];
  let prev: { left: number; right: number; list: boolean; text: string } | null = null;
  for (const l of lines) {
    const indent = l.left - margin;
    // Centered lines (name, contact line) are far from both margins.
    const centered = indent > 40 && Math.abs(indent - (rightEdge - l.right)) < 12;
    const hasBullet = BULLET_START.test(l.text);
    const list = !centered && (hasBullet || indent >= LIST_INDENT);
    // Wrapped: the line above ran to the right margin, this one starts at the same place, and it
    // reads as a continuation (lowercase start, or a list item whose line above didn't end a sentence).
    const wrapped: boolean = !!prev && !hasBullet && Math.abs(l.left - prev.left) < 12
      && prev.right >= rightEdge - WRAP_SLACK && !prev.text.includes(' | ') && !l.text.includes(' | ')
      && (/^[a-z(]/.test(l.text) || (prev.list && !/[.!?;:]$/.test(prev.text)));
    if (wrapped && prev && out.length) {
      out[out.length - 1] += ` ${l.text}`;
      prev = { left: prev.left, right: l.right, list: prev.list, text: l.text };
    } else {
      out.push(list && !hasBullet ? `• ${l.text}` : l.text);
      prev = { left: l.left, right: l.right, list, text: l.text };
    }
  }
  return out;
}

/**
 * DOCX text keeping headings, paragraphs and list items as separate lines.
 * pageCount: the page count Word saved in docProps/app.xml (0 when absent). It is metadata from
 * the last save, not a fresh layout, so callers label it as such.
 */
export async function parseDocx(bytes: Uint8Array): Promise<ParsedDocument> {
  let html: string;
  try {
    const result = await mammoth.convertToHtml({ buffer: Buffer.from(bytes) });
    html = result.value;
  } catch {
    throw new ImportError('malformed');
  }
  const text = htmlToLines(html);
  return { text, pageCount: docxSavedPageCount(bytes) ?? 0, scanned: false };
}

/**
 * Reads <Pages> from docProps/app.xml inside a DOCX (a ZIP). Uses the ZIP central directory,
 * so entries written with data descriptors work too. Returns null when anything is missing
 * or unusual: it never throws. Exported for tests.
 */
export function docxSavedPageCount(bytes: Uint8Array): number | null {
  try {
    const buf = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    // End of central directory: signature 0x06054b50, within the last 64 KiB + 22 bytes.
    let eocd = -1;
    for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65_557); i--) {
      if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) return null;
    const entries = buf.readUInt16LE(eocd + 10);
    let p = buf.readUInt32LE(eocd + 16);
    for (let n = 0; n < entries && p + 46 <= buf.length; n++) {
      if (buf.readUInt32LE(p) !== 0x02014b50) return null;
      const method = buf.readUInt16LE(p + 10);
      const compressedSize = buf.readUInt32LE(p + 20);
      const nameLen = buf.readUInt16LE(p + 28);
      const extraLen = buf.readUInt16LE(p + 30);
      const commentLen = buf.readUInt16LE(p + 32);
      const localOffset = buf.readUInt32LE(p + 42);
      const name = buf.toString('latin1', p + 46, p + 46 + nameLen);
      if (name === 'docProps/app.xml') {
        if (compressedSize > 1_000_000 || buf.readUInt32LE(localOffset) !== 0x04034b50) return null;
        const start = localOffset + 30 + buf.readUInt16LE(localOffset + 26) + buf.readUInt16LE(localOffset + 28);
        const raw = buf.subarray(start, start + compressedSize);
        const xml = (method === 8 ? inflateRawSync(raw, { maxOutputLength: 2_000_000 }) : method === 0 ? raw : null)?.toString('utf8');
        const pages = Number(xml?.match(/<(?:\w+:)?Pages>(\d{1,4})<\/(?:\w+:)?Pages>/)?.[1]);
        return Number.isInteger(pages) && pages > 0 ? pages : null;
      }
      p += 46 + nameLen + extraLen + commentLen;
    }
    return null;
  } catch {
    return null;
  }
}

/** Exported for tests. */
export function htmlToLines(html: string): string {
  return html
    .replace(/<li[^>]*>/gi, '\n• ')
    .replace(/<\/(p|h[1-6]|li|tr|div)>/gi, '\n')
    .replace(/<\/t[dh]>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .split('\n')
    .map(l => l.replace(/\s+/g, ' ').trim())
    .filter(l => l && l !== '•')
    .join('\n');
}
