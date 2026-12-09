import 'server-only';
import { z } from 'zod';
import { aiPolicy } from '@/lib/ai/config';
import { generateStructured, transcribePdf, type AiUsage } from '@/lib/ai/gemini';
import { EXTRACTION_SYSTEM, OCR_INSTRUCTION, OCR_SYSTEM, wrapResumeText } from '@/lib/ai/prompts/import';
import { ExtractedResumeSchema, type ExtractedResume } from './schema';

export { safeAiErrorInfo as safeErrorInfo } from '@/lib/ai/gemini';

/**
 * Provider adapters for import (decisions D1, D2). The pipeline depends only on these interfaces.
 * Since v1.3.2 the provider is Google Gemini (server-side, GEMINI_API_KEY); see src/lib/ai.
 */
export interface UncertainField { field: string; reason: string }

export interface AiExtraction {
  data: ExtractedResume;
  uncertain: UncertainField[];
  usage: AiUsage;
}

export interface OcrProvider {
  readonly name: string;
  /** Returns the document's text in reading order. */
  readPdf(bytes: Uint8Array): Promise<{ text: string; usage: AiUsage }>;
}

export interface AiExtractor {
  readonly name: string;
  extract(text: string): Promise<AiExtraction>;
}

/** What Gemini returns: the import schema plus the fields it wasn't sure about. */
export const AiExtractionSchema = ExtractedResumeSchema.extend({
  uncertain_fields: z.array(z.object({ field: z.string(), reason: z.string() })),
});

const FIELD_PATH = /^[a-z_]+(\[\d{1,3}\])?(\.[a-z_]+)?(\[\d{1,3}\])?$/;

export class GeminiExtractor implements AiExtractor {
  readonly name = 'gemini';
  async extract(text: string): Promise<AiExtraction> {
    const { data, usage } = await generateStructured({
      feature: 'import',
      system: EXTRACTION_SYSTEM,
      userText: wrapResumeText(text),
      schema: AiExtractionSchema,
      timeoutMs: 90_000,
      maxOutputTokens: 16_000,
    });
    const { uncertain_fields, ...extraction } = data;
    const uncertain = uncertain_fields
      .filter(u => FIELD_PATH.test(u.field))
      .slice(0, 20)
      .map(u => ({ field: u.field, reason: u.reason.replace(/\s+/g, ' ').trim().slice(0, 160) }));
    return { data: extraction, uncertain, usage };
  }
}

export class GeminiOcr implements OcrProvider {
  readonly name = 'gemini';
  async readPdf(bytes: Uint8Array) {
    const { data, usage } = await transcribePdf(bytes, OCR_SYSTEM, OCR_INSTRUCTION);
    return { text: data, usage };
  }
}

export function aiConfigured(): boolean {
  return aiPolicy().enabled;
}
export function getOcrProvider(): OcrProvider | null {
  return aiConfigured() ? new GeminiOcr() : null;
}
export function getAiExtractor(): AiExtractor | null {
  return aiConfigured() ? new GeminiExtractor() : null;
}
