/**
 * Item recognition. `AnthropicRecognizer` calls Claude vision with structured
 * outputs; `FixtureRecognizer` returns canned results so everything else
 * (validation, metering, errors) can run without an API key.
 */
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { ModelScanResultSchema, type ModelScanResult, type ScanMode, type ScanRequest } from './contract.ts';
import { ScanError } from './errors.ts';
import { FIXTURES } from './fixtures.ts';
import { modeInstruction, SYSTEM_PROMPT } from './prompt.ts';

export interface RecognizeInput {
  mode: ScanMode;
  context: ScanRequest['context'];
  image: ScanRequest['image'];
}

export interface RecognizeOutput {
  result: ModelScanResult;
  model: string;
  usage: { input_tokens: number; output_tokens: number };
}

export interface Recognizer {
  recognize(input: RecognizeInput): Promise<RecognizeOutput>;
}

export type Effort = 'low' | 'medium' | 'high' | 'xhigh' | 'max';

export interface AnthropicRecognizerOptions {
  client: Pick<Anthropic, 'beta'>;
  /** e.g. claude-opus-5-5 (default). Set via SCAN_MODEL. */
  model: string;
  /** Thinking depth / cost lever. Set via SCAN_EFFORT. */
  effort: Effort;
  /** Server-side refusal fallback ("default" routes declines to another model); null disables. */
  fallbacks: 'default' | null;
}

export const DEFAULT_MODEL = 'claude-opus-5-5';
export const DEFAULT_EFFORT: Effort = 'medium';
const FALLBACK_BETA = 'server-side-fallback-2026-07-01';

export class AnthropicRecognizer implements Recognizer {
  constructor(private readonly opts: AnthropicRecognizerOptions) {}

  async recognize({ mode, context, image }: RecognizeInput): Promise<RecognizeOutput> {
    let message;
    try {
      message = await this.opts.client.beta.messages.parse({
        model: this.opts.model,
        max_tokens: 16000,
        system: SYSTEM_PROMPT,
        output_config: { format: betaZodOutputFormat(ModelScanResultSchema), effort: this.opts.effort },
        ...(this.opts.fallbacks ? { betas: [FALLBACK_BETA], fallbacks: this.opts.fallbacks } : {}),
        messages: [
          {
            role: 'user',
            content: [
              { type: 'image', source: { type: 'base64', media_type: image.media_type, data: image.data_base64 } },
              { type: 'text', text: modeInstruction(mode, context) },
            ],
          },
        ],
      });
    } catch (e) {
      throw mapAnthropicError(e);
    }

    if (message.stop_reason === 'refusal') throw new ScanError('refused', 'The model declined to process this image.');
    if (message.stop_reason === 'max_tokens') throw new ScanError('unparseable', 'The item list was too long to finish. Try a closer photo.');
    if (!message.parsed_output) throw new ScanError('unparseable', 'The model response could not be parsed.');

    return {
      result: message.parsed_output,
      model: message.model,
      usage: { input_tokens: message.usage.input_tokens, output_tokens: message.usage.output_tokens },
    };
  }
}

/** Typed SDK errors → contract error codes (most specific first). */
export function mapAnthropicError(e: unknown): ScanError {
  if (e instanceof ScanError) return e;
  if (e instanceof Anthropic.RateLimitError) return new ScanError('rate_limited', 'The AI service is busy. Retrying shortly.', true, 30);
  if (e instanceof Anthropic.BadRequestError) return new ScanError('invalid_image', 'The image could not be processed.');
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
    return new ScanError('scans_disabled', 'Scanning is temporarily unavailable.', true, 300);
  }
  if (e instanceof Anthropic.APIError) return new ScanError('upstream_error', 'The AI service had a problem. Retrying shortly.', true, 20);
  return new ScanError('upstream_error', 'Unexpected error contacting the AI service.', true, 20);
}

/** Keyless stand-in: same output shape, zero cost. */
export class FixtureRecognizer implements Recognizer {
  async recognize({ mode }: RecognizeInput): Promise<RecognizeOutput> {
    return { result: FIXTURES[mode], model: 'fixture', usage: { input_tokens: 0, output_tokens: 0 } };
  }
}
