import { ERROR_STATUS, type ErrorCode, type ErrorResponse } from './contract.ts';

/** A failure with a stable, client-facing error code (see contract.ts). */
export class ScanError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly retryable = false,
    readonly retryAfterS?: number,
  ) {
    super(message);
    this.name = 'ScanError';
  }
}

export const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } as const;

export function errorResponse(err: ScanError): Response {
  const body: ErrorResponse = {
    error: {
      code: err.code,
      message: err.message,
      retryable: err.retryable,
      ...(err.retryAfterS !== undefined ? { retry_after_s: err.retryAfterS } : {}),
    },
  };
  const headers: Record<string, string> = { ...JSON_HEADERS };
  if (err.retryAfterS !== undefined) headers['retry-after'] = String(err.retryAfterS);
  return new Response(JSON.stringify(body), { status: ERROR_STATUS[err.code], headers });
}
