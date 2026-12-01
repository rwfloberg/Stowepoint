/**
 * Calls our backend (never Anthropic directly — the API key lives server-side).
 * Auth in M1: a stable per-install device id header, accepted by the local dev
 * server. M2 swaps in a Supabase anonymous-session JWT (see ADR 0001).
 */
import { ErrorResponseSchema, ScanResponseSchema, type ScanRequest, type ScanResponse } from '../contract/scan';
import { ScanClientError, type ScanClient } from './scanClient';

export interface RemoteScanClientOptions {
  endpoint: string;
  getAuthHeaders: () => Promise<Record<string, string>>;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export class RemoteScanClient implements ScanClient {
  readonly kind = 'remote' as const;

  constructor(private readonly opts: RemoteScanClientOptions) {}

  async scan(request: ScanRequest): Promise<ScanResponse> {
    const doFetch = this.opts.fetchImpl ?? fetch;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.opts.timeoutMs ?? 90_000);
    let res: Response;
    try {
      res = await doFetch(this.opts.endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(await this.opts.getAuthHeaders()) },
        body: JSON.stringify(request),
        signal: controller.signal,
      });
    } catch (e) {
      const aborted = e instanceof Error && e.name === 'AbortError';
      throw new ScanClientError(aborted ? 'timeout' : 'offline', aborted ? 'Request timed out' : 'Network unavailable', true);
    } finally {
      clearTimeout(timer);
    }

    let body: unknown;
    try {
      body = await res.json();
    } catch {
      throw new ScanClientError('bad_response', `Unreadable response (HTTP ${res.status})`, res.status >= 500);
    }

    if (res.ok) {
      const parsed = ScanResponseSchema.safeParse(body);
      if (!parsed.success) throw new ScanClientError('bad_response', 'Response did not match the API contract', false);
      return parsed.data;
    }

    const err = ErrorResponseSchema.safeParse(body);
    if (!err.success) throw new ScanClientError('bad_response', `HTTP ${res.status}`, res.status >= 500);
    const { code, message, retryable, retry_after_s } = err.data.error;
    throw new ScanClientError(code, message, retryable, retry_after_s);
  }
}
