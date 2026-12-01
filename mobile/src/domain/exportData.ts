/** Free, lossless export (CSV for spreadsheets, JSON for backups). */
import type { ItemWithPlace } from './types';

const COLUMNS: { header: string; get: (i: ItemWithPlace) => string | number | null }[] = [
  { header: 'location', get: (i) => i.locationName },
  { header: 'zone', get: (i) => i.zoneName },
  { header: 'name', get: (i) => i.name },
  { header: 'brand', get: (i) => i.brand },
  { header: 'category', get: (i) => i.category },
  { header: 'quantity', get: (i) => i.quantity },
  { header: 'unit', get: (i) => i.unit },
  { header: 'size', get: (i) => i.sizeText },
  { header: 'fill_level', get: (i) => i.fillLevel },
  { header: 'expiry_date', get: (i) => i.expiryDate },
  { header: 'part_number', get: (i) => i.partNumber },
  { header: 'notes', get: (i) => i.notes },
  { header: 'last_seen_at', get: (i) => i.lastSeenAt },
  { header: 'updated_at', get: (i) => i.updatedAt },
];

export function csvCell(value: string | number | null): string {
  if (value === null || value === undefined) return '';
  const s = String(value);
  // Neutralize spreadsheet formula injection, then quote when needed.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCsv(items: ItemWithPlace[]): string {
  const lines = [COLUMNS.map((c) => c.header).join(',')];
  for (const item of items) lines.push(COLUMNS.map((c) => csvCell(c.get(item))).join(','));
  return lines.join('\r\n') + '\r\n';
}

export function toJson(items: ItemWithPlace[], appName: string, exportedAt: string): string {
  return JSON.stringify({ format: `${appName.toLowerCase()}-export`, version: 1, exportedAt, items }, null, 2);
}
