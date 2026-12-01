import type { ErrorCode, ScanRequest, ScanResponse } from '../contract/scan';

/** Client-only codes on top of the server's ErrorCode set. */
export type ClientErrorCode = ErrorCode | 'offline' | 'timeout' | 'bad_response';

export class ScanClientError extends Error {
  constructor(
    readonly code: ClientErrorCode,
    message: string,
    readonly retryable: boolean,
    readonly retryAfterS?: number,
  ) {
    super(message);
    this.name = 'ScanClientError';
  }
}

export interface ScanClient {
  readonly kind: 'mock' | 'remote';
  scan(request: ScanRequest): Promise<ScanResponse>;
}

/** Friendly copy for each failure, shown on the processing screen. */
export function describeScanError(code: string | null): string {
  switch (code) {
    case 'offline':
      return 'No connection. Your photo is saved and will scan automatically when you’re back online.';
    case 'timeout':
    case 'upstream_error':
    case 'rate_limited':
      return 'The scanner is busy. We’ll retry automatically in a moment.';
    case 'quota_exceeded':
      return 'You’ve used all your free scans.';
    case 'no_items':
      return 'We couldn’t find any items in that photo. Try getting closer, with more light.';
    case 'refused':
    case 'unparseable':
      return 'We couldn’t read this photo. You weren’t charged a scan — try again or add items by hand.';
    case 'invalid_image':
    case 'image_too_large':
      return 'That image couldn’t be processed. Please retake it.';
    case 'scans_disabled':
      return 'Scanning is paused for maintenance. Your photo is saved in the queue.';
    case 'unauthorized':
      return 'Your session expired. Please try again.';
    default:
      return 'Something went wrong while scanning.';
  }
}
