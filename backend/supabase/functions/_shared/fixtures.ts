/** Canned model output for keyless development and tests. */
import type { ExtractedItem, ModelScanResult, ScanMode } from './contract.ts';

const x = (name: string, rest: Partial<ExtractedItem> = {}): ExtractedItem => ({
  name,
  brand: null,
  category: 'other',
  quantity: 1,
  unit: 'each',
  size_text: null,
  fill_level: null,
  part_number: null,
  expiry_date: null,
  confidence: 0.92,
  quantity_is_estimate: false,
  notes: null,
  ...rest,
});

export const FIXTURES: Record<ScanMode, ModelScanResult> = {
  food: {
    scene_summary: 'Fridge with three shelves (fixture).',
    image_quality: 'good',
    warnings: [],
    items: [
      x('Ketchup', { category: 'condiment', quantity: 2, unit: 'bottle' }),
      x('Dijon mustard', { category: 'condiment', unit: 'jar' }),
      x('Beer', { category: 'beverage', quantity: 9, unit: 'can', quantity_is_estimate: true }),
      x('Sparkling water', { category: 'beverage', quantity: 2, unit: 'can' }),
      x('Limes', { category: 'food', quantity: 2 }),
    ],
  },
  tools: {
    scene_summary: 'Tool locker (fixture).',
    image_quality: 'good',
    warnings: [],
    items: [x('Adjustable wrench', { category: 'tool', size_text: '10 in' }), x('Screwdriver set', { category: 'tool', unit: 'set' })],
  },
  parts: {
    scene_summary: 'Spares bin (fixture).',
    image_quality: 'partial',
    warnings: ['Fixture data: no AI was called.'],
    items: [x('Raw water impeller', { category: 'spare_part', part_number: '1210-0001' }), x('Oil filter', { category: 'spare_part', quantity: 2 })],
  },
  general: {
    scene_summary: 'Storage locker (fixture).',
    image_quality: 'good',
    warnings: [],
    items: [x('Life jackets', { category: 'safety', quantity: 4 })],
  },
};
