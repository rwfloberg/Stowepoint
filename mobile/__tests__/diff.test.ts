import type { ExtractedItem } from '../src/contract/scan';
import { detectChanges, diffScan, sanitizeQuantity } from '../src/domain/diff';
import type { Item } from '../src/domain/types';

const now = '2026-12-01T12:00:00.000Z';

function item(name: string, rest: Partial<Item> = {}): Item {
  return {
    id: `id-${name}`,
    zoneId: 'z',
    locationId: 'l',
    name,
    nameNorm: name.toLowerCase(),
    brand: null,
    category: 'food',
    quantity: 1,
    unit: 'each',
    sizeText: null,
    fillLevel: null,
    expiryDate: null,
    partNumber: null,
    notes: null,
    photoUri: null,
    source: 'scan',
    confidence: 0.9,
    lastSeenAt: now,
    lastSeenScanId: null,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    dirty: false,
    ownerId: null,
    ...rest,
  };
}

function ex(name: string, rest: Partial<ExtractedItem> = {}): ExtractedItem {
  return {
    name,
    brand: null,
    category: 'food',
    quantity: 1,
    unit: 'each',
    size_text: null,
    fill_level: null,
    part_number: null,
    expiry_date: null,
    confidence: 0.9,
    quantity_is_estimate: false,
    notes: null,
    ...rest,
  };
}

describe('diffScan', () => {
  const current = [
    item('Ketchup', { brand: 'Heinz', quantity: 1 }),
    item('Mayonnaise', { brand: "Hellmann's" }),
    item('Beer', { brand: 'Modelo', quantity: 6, unit: 'can' }),
    item('Limes', { quantity: 3 }),
  ];

  it('classifies new, changed, unchanged and not-seen items', () => {
    const d = diffScan(current, [
      ex('Ketchup', { brand: 'Heinz', quantity: 2 }),
      ex('Beer', { brand: 'Modelo', quantity: 6, unit: 'can' }),
      ex('Lime', { quantity: 3 }),
      ex('Salsa'),
    ]);
    expect(d.added.map((a) => a.extracted.name)).toEqual(['Salsa']);
    expect(d.changed.map((c) => c.item.name)).toEqual(['Ketchup']);
    expect(d.changed[0]!.changes).toEqual([{ field: 'quantity', from: 1, to: 2 }]);
    expect(d.unchanged.map((u) => u.item.name).sort()).toEqual(['Beer', 'Limes']);
    expect(d.notSeen.map((n) => n.item.name)).toEqual(['Mayonnaise']);
  });

  it('does not match the same brand-less name to two different items', () => {
    const d = diffScan([item('Beer', { brand: 'Modelo' }), item('Beer', { id: 'b2', brand: 'Corona' })], [ex('Beer', { brand: 'Corona' })]);
    expect(d.unchanged).toHaveLength(1);
    expect(d.unchanged[0]!.item.id).toBe('b2');
    expect(d.notSeen).toHaveLength(1);
  });

  it('a conflicting part number blocks a name match', () => {
    const d = diffScan([item('Oil filter', { partNumber: 'A-1' })], [ex('Oil filter', { part_number: 'B-2' })]);
    expect(d.added).toHaveLength(1);
    expect(d.notSeen).toHaveLength(1);
  });

  it('ignores soft-deleted items', () => {
    const d = diffScan([item('Ketchup', { deletedAt: now })], [ex('Ketchup')]);
    expect(d.added).toHaveLength(1);
    expect(d.notSeen).toHaveLength(0);
  });

  it('handles an empty scan: everything is not-seen, nothing is removed by default', () => {
    const d = diffScan(current, []);
    expect(d.notSeen).toHaveLength(current.length);
  });
});

describe('detectChanges', () => {
  it('never erases known data with nulls', () => {
    const changes = detectChanges(ex('Ketchup', { brand: null, size_text: null }), item('Ketchup', { brand: 'Heinz', sizeText: '20 oz' }));
    expect(changes).toEqual([]);
  });
  it('reports newly read fields', () => {
    const changes = detectChanges(ex('Flares', { expiry_date: '2027-02-28' }), item('Flares'));
    expect(changes).toEqual([{ field: 'expiryDate', from: null, to: '2027-02-28' }]);
  });
});

describe('sanitizeQuantity', () => {
  it('clamps garbage to 1 and rounds', () => {
    expect(sanitizeQuantity(Number.NaN)).toBe(1);
    expect(sanitizeQuantity(-2)).toBe(1);
    expect(sanitizeQuantity(2.333)).toBe(2.33);
  });
});
