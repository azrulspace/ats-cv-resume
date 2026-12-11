import 'server-only';
import { ApiError, GoogleGenAI, type GenerateContentResponse, type ThinkingLevel } from '@google/genai';
import { z } from 'zod';
import { aiFallbackModel, aiModel, estimateCostUsd, thinkingLevel, type AiFeature } from './config';
import { AiError } from './errors';

/**
 * Gemini provider adapter: the only file that talks to the Gemini Developer API.
 * Business code calls generateStructured() / transcribePdf() and gets validated data back.
 *
 * - Server only; the key comes from GEMINI_API_KEY and is never logged or returned.
 * - Explicit timeout; for 429/5xx one retry, then (if configured) up to two tries on the fallback model.
 *   At most 4 attempts, never for timeouts or bad requests. Safety and truncation handling.
 * - Output is parsed as JSON and validated with Zod here, whatever the model claims.
 * - Logs one line per call: feature, model, status, latency, token counts. Never prompts or CV text.
 */
export interface AiUsage {
  model: string;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
  costUsd: number;
}

export interface AiResult<T> {
  data: T;
  usage: AiUsage;
}

type Client = Pick<GoogleGenAI, 'models'>;
let client: Client | null = null;
let clientFactory: () => Client = () => new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  // Our own retry below; the SDK's would multiply attempts.
  httpOptions: { retryOptions: { attempts: 1 } },
});

function gemini(): Client {
  if (!process.env.GEMINI_API_KEY) throw new AiError('not_configured');
  client ??= clientFactory();
  return client;
}

/** Tests only: replace the SDK client. */
export function setGeminiClientForTests(factory: (() => Client) | null) {
  client = null;
  if (factory) clientFactory = factory;
}

const BLOCKED_FINISH = new Set(['SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'SPII', 'RECITATION', 'IMAGE_SAFETY']);
const RETRY_DELAY_MS = { rate_limited: 2000, unavailable: 1000 } as const;

/** Models to try in order: main model twice, then the fallback model twice (when configured). */
function attemptPlan(): string[] {
  const main = aiModel();
  const fallback = aiFallbackModel();
  return fallback ? [main, main, fallback, fallback] : [main, main];
}
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

/** JSON Schema for Gemini's responseJsonSchema from a Zod schema (validation still happens here). */
/**
 * Size limits (lengths, item counts, numeric bounds) make Gemini refuse a large schema
 * ("too many states for serving"), so they are removed from the schema it receives.
 * The Zod schema still validates types and enums, and callers cap sizes in code.
 */
const SIZE_KEYWORDS = new Set(['maxLength', 'minLength', 'maxItems', 'minItems', 'minimum', 'maximum', 'pattern', 'format']);
function stripSizeLimits(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(stripSizeLimits);
  if (node && typeof node === 'object') {
    return Object.fromEntries(Object.entries(node).filter(([k]) => !SIZE_KEYWORDS.has(k)).map(([k, v]) => [k, stripSizeLimits(v)]));
  }
  return node;
}

export function toGeminiSchema(schema: z.ZodType): Record<string, unknown> {
  const json = stripSizeLimits(z.toJSONSchema(schema)) as Record<string, unknown>;
  delete json.$schema;
  return json;
}

function classify(e: unknown): AiError {
  if (e instanceof AiError) return e;
  if (e instanceof ApiError) {
    if (e.status === 429) return new AiError('rate_limited', 429);
    if (e.status === 408 || e.status === 504) return new AiError('timeout', e.status);
    if (e.status >= 500) return new AiError('unavailable', e.status);
    if (e.status === 401 || e.status === 403) return new AiError('not_configured', e.status);
    return new AiError('bad_request', e.status);
  }
  const name = (e as { name?: string })?.name;
  if (name === 'AbortError' || name === 'TimeoutError') return new AiError('timeout');
  return new AiError('internal');
}

function log(feature: AiFeature | 'ocr', model: string, status: string, latencyMs: number, inTok = 0, outTok = 0) {
  console.info(JSON.stringify({ evt: 'ai_call', feature, model, status, latency_ms: latencyMs, input_tokens: inTok, output_tokens: outTok }));
}

function usageOf(res: GenerateContentResponse, model: string, latencyMs: number): AiUsage {
  const u = res.usageMetadata;
  const inputTokens = u?.promptTokenCount ?? 0;
  const outputTokens = (u?.candidatesTokenCount ?? 0) + (u?.thoughtsTokenCount ?? 0);
  return { model, inputTokens, outputTokens, latencyMs, costUsd: estimateCostUsd(inputTokens, outputTokens) };
}

/** Text of a response, or a classified error for blocked / truncated / empty answers. */
function textOf(res: GenerateContentResponse): string {
  if (res.promptFeedback?.blockReason) throw new AiError('blocked');
  const finish = res.candidates?.[0]?.finishReason;
  if (finish && BLOCKED_FINISH.has(finish)) throw new AiError('blocked');
  if (finish === 'MAX_TOKENS') throw new AiError('truncated');
  const text = res.text;
  if (!text || !text.trim()) throw new AiError('invalid_output');
  return text;
}

interface CallOptions {
  feature: AiFeature | 'ocr';
  system: string;
  parts: ({ text: string } | { inlineData: { mimeType: string; data: string } })[];
  timeoutMs: number;
  maxOutputTokens: number;
  json?: Record<string, unknown>;
  /** Total time for all attempts. With a budget, a timed-out attempt is retried if enough time is left. */
  budgetMs?: number;
}

/** A retry needs at least this much time left in the budget to be worth starting. */
const MIN_ATTEMPT_MS = 45_000;

async function call(opts: CallOptions): Promise<{ text: string; usage: AiUsage }> {
  const plan = attemptPlan();
  const level = thinkingLevel();
  const deadline = opts.budgetMs ? Date.now() + opts.budgetMs : null;
  for (let attempt = 1; ; attempt++) {
    const model = plan[attempt - 1];
    const started = Date.now();
    // Each attempt gets its own timeout, never past the overall budget.
    const timeoutMs = deadline ? Math.min(opts.timeoutMs, deadline - started) : opts.timeoutMs;
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), timeoutMs);
    try {
      const res = await gemini().models.generateContent({
        model,
        contents: [{ role: 'user', parts: opts.parts }],
        config: {
          systemInstruction: opts.system,
          maxOutputTokens: opts.maxOutputTokens,
          abortSignal: abort.signal,
          httpOptions: { timeout: timeoutMs },
          ...(level ? { thinkingConfig: { thinkingLevel: level as ThinkingLevel } } : {}),
          ...(opts.json ? { responseMimeType: 'application/json', responseJsonSchema: opts.json } : {}),
        },
      });
      const latency = Date.now() - started;
      const usage = usageOf(res, model, latency);
      try {
        const text = textOf(res);
        log(opts.feature, model, 'ok', latency, usage.inputTokens, usage.outputTokens);
        return { text, usage };
      } catch (e) {
        const err = classify(e);
        log(opts.feature, model, err.code, latency, usage.inputTokens, usage.outputTokens);
        throw Object.assign(err, { usage });
      }
    } catch (e) {
      const err = classify(e);
      if (!('usage' in err)) log(opts.feature, model, err.code, Date.now() - started);
      const timedOut = err.code === 'timeout' && deadline !== null;
      const timeLeft = deadline === null || deadline - Date.now() > MIN_ATTEMPT_MS;
      if ((err.retryable || timedOut) && attempt < plan.length && timeLeft) {
        await sleep(RETRY_DELAY_MS[err.code as keyof typeof RETRY_DELAY_MS] ?? 0);
        continue;
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }
}

/**
 * Structured generation: Gemini returns JSON for `schema`; the result is validated with the same
 * Zod schema. Text from users (CVs) goes in `userText` and is wrapped as data, never as instructions.
 */
export async function generateStructured<S extends z.ZodType>(opts: {
  feature: AiFeature;
  system: string;
  userText: string;
  schema: S;
  timeoutMs?: number;
  maxOutputTokens?: number;
  budgetMs?: number;
}): Promise<AiResult<z.infer<S>>> {
  const { text, usage } = await call({
    feature: opts.feature,
    system: opts.system,
    parts: [{ text: opts.userText }],
    budgetMs: opts.budgetMs,
    timeoutMs: opts.timeoutMs ?? 90_000,
    maxOutputTokens: opts.maxOutputTokens ?? 16_000,
    json: toGeminiSchema(opts.schema),
  });
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw Object.assign(new AiError('invalid_output'), { usage });
  }
  const result = opts.schema.safeParse(parsed);
  if (!result.success) throw Object.assign(new AiError('invalid_output'), { usage });
  return { data: result.data, usage };
}

/** Plain-text transcription of a scanned PDF (OCR). */
export async function transcribePdf(bytes: Uint8Array, system: string, instruction: string): Promise<AiResult<string>> {
  const { text, usage } = await call({
    feature: 'ocr',
    system,
    parts: [{ inlineData: { mimeType: 'application/pdf', data: Buffer.from(bytes).toString('base64') } }, { text: instruction }],
    timeoutMs: 90_000,
    maxOutputTokens: 16_000,
  });
  return { data: text.trim(), usage };
}

/** Usage attached to an AiError (when the provider answered but the answer was unusable). */
export function usageFromError(e: unknown): AiUsage | null {
  return (e as { usage?: AiUsage })?.usage ?? null;
}

/** Safe-to-log description of any error (no content). */
export function safeAiErrorInfo(e: unknown): string {
  if (e instanceof AiError) return `AiError code=${e.code} status=${e.status ?? 'none'}`;
  return e instanceof Error ? e.name : 'unknown';
}
