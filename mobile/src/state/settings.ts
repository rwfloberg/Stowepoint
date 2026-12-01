/** Typed keys for the settings key/value table. */
import type { Repository } from '../db/repository';

export type ConsentState = 'granted' | 'declined' | 'unset';

export interface QuotaSnapshot {
  used: number;
  limit: number;
  resetsAt: string | null;
  updatedAt: string;
}

export const SETTINGS = {
  onboardingDone: 'onboarding.done',
  aiConsent: 'ai.consent',
  quota: 'scan.quota',
  deviceId: 'device.id',
} as const;

export async function getConsent(repo: Repository): Promise<ConsentState> {
  return repo.getSetting<ConsentState>(SETTINGS.aiConsent, 'unset');
}

export async function getOrCreateDeviceId(repo: Repository): Promise<string> {
  const existing = await repo.getSetting<string | null>(SETTINGS.deviceId, null);
  if (existing) return existing;
  const id = repo.newId();
  await repo.setSetting(SETTINGS.deviceId, id);
  return id;
}
