/**
 * Typed access to public build-time configuration.
 * Only EXPO_PUBLIC_* variables are inlined into the bundle; never put secrets here.
 */
export type ScanMode = 'mock' | 'remote';

function readScanMode(value: string | undefined): ScanMode {
  return value === 'remote' ? 'remote' : 'mock';
}

export const ENV = {
  /** `mock` uses the on-device fake recognizer; `remote` calls the backend. */
  scanMode: readScanMode(process.env.EXPO_PUBLIC_SCAN_MODE),
  /** Full URL of the scan endpoint, e.g. http://192.168.1.20:8787/v1/scan */
  scanEndpoint: process.env.EXPO_PUBLIC_SCAN_ENDPOINT ?? 'http://localhost:8787/v1/scan',
  appVersion: '1.0.0',
} as const;
