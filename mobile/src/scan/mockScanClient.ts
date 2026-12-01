/**
 * On-device fake recognizer. Lets the whole scan flow be demoed in Expo Go
 * without a backend or API key (EXPO_PUBLIC_SCAN_MODE=mock, the default).
 */
import type { ScanRequest, ScanResponse } from '../contract/scan';
import { MOCK_RESULTS } from './mockFixtures';
import type { ScanClient } from './scanClient';

export const MOCK_SCAN_LIMIT = 100;

export class MockScanClient implements ScanClient {
  readonly kind = 'mock' as const;
  private used = 0;

  constructor(private readonly delayMs = 1400) {}

  async scan(request: ScanRequest): Promise<ScanResponse> {
    await new Promise((r) => setTimeout(r, this.delayMs));
    const result = MOCK_RESULTS[request.mode];
    this.used += 1;
    return {
      scan_id: request.client_scan_id,
      model: 'mock-recognizer',
      items: result.items,
      scene: { summary: result.scene_summary, image_quality: result.image_quality, warnings: result.warnings },
      quota: { used: this.used, limit: MOCK_SCAN_LIMIT, resets_at: null },
      usage: { input_tokens: 0, output_tokens: 0 },
    };
  }
}
