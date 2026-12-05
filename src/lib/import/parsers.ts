import 'server-only';
import { getDocumentProxy } from 'unpdf';
import mammoth from 'mammoth';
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
      type Item = { str: string; x: number; y: number; h: number };
      const items: Item[] = [];
      for (const it of content.items as { str?: string; transform?: number[]; height?: number }[]) {
        if (!it.str || !it.transform) continue;
        items.push({ str: it.str, x: it.transform[4], y: it.transform[5], h: it.height || Math.hypot(it.transform[2], it.transform[3]) || 10 });
      }
      items.sort((a, b) => b.y - a.y || a.x - b.x);
      const lines: Item[][] = [];
      for (const item of items) {
        const line = lines[lines.length - 1];
        if (line && Math.abs(line[0].y - item.y) <= Math.max(2, item.h * 0.5)) line.push(item);
        else lines.push([item]);
      }
      pages.push(
        lines
          .map(line => line.sort((a, b) => a.x - b.x).map(i => i.str).join(' ').replace(/\s+/g, ' ').trim())
          .filter(Boolean)
          .join('\n'),
      );
    }

    const text = pages.join('\n').trim();
    const meaningful = text.replace(/[^\p{L}\p{N}]/gu, '').length;
    return { text, pageCount, scanned: meaningful < SCANNED_CHARS_PER_PAGE * pageCount };
  } finally {
    await pdf.cleanup().catch(() => {});
    await pdf.loadingTask?.destroy().catch(() => {});
  }
}

/** DOCX text keeping headings, paragraphs and list items as separate lines. */
export async function parseDocx(bytes: Uint8Array): Promise<ParsedDocument> {
  let html: string;
  try {
    const result = await mammoth.convertToHtml({ buffer: Buffer.from(bytes) });
    html = result.value;
  } catch {
    throw new ImportError('malformed');
  }
  const text = htmlToLines(html);
  return { text, pageCount: 0, scanned: false };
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
