/**
 * Canned recognizer output per scan mode. Designed against the demo seed so a
 * demo scan of the boat produces a realistic mix of new / changed / unchanged /
 * not-seen rows.
 */
import type { ExtractedItem, ModelScanResult, ScanMode } from '../contract/scan';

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
  confidence: 0.93,
  quantity_is_estimate: false,
  notes: null,
  ...rest,
});

export const MOCK_RESULTS: Record<ScanMode, ModelScanResult> = {
  food: {
    scene_summary: 'Small galley fridge, three shelves and a door rack.',
    image_quality: 'good',
    warnings: [],
    items: [
      x('Ketchup', { brand: 'Heinz', category: 'condiment', quantity: 2, unit: 'bottle', size_text: '20 oz', fill_level: 'full' }),
      x('Dijon mustard', { brand: 'Grey Poupon', category: 'condiment', unit: 'jar' }),
      x('Beer', { brand: 'Modelo', category: 'beverage', quantity: 9, unit: 'can', size_text: '12 oz', quantity_is_estimate: true, confidence: 0.86 }),
      x('Sparkling water', { brand: 'LaCroix', category: 'beverage', quantity: 4, unit: 'can' }),
      x('Limes', { category: 'food', quantity: 2 }),
      x('Hot sauce', { brand: 'Cholula', category: 'condiment', unit: 'bottle' }),
      x('Cheddar cheese', { brand: 'Tillamook', category: 'food', unit: 'pack' }),
      x('Salsa', { brand: 'Frontera', category: 'condiment', unit: 'jar', confidence: 0.71 }),
      x('Hummus', { brand: 'Sabra', category: 'food', confidence: 0.58, notes: 'Partly hidden behind the cheese' }),
      x('White wine', { brand: 'Kim Crawford', category: 'beverage', unit: 'bottle', size_text: '750 ml' }),
    ],
  },
  tools: {
    scene_summary: 'Lazarette locker with a tool bag and loose supplies.',
    image_quality: 'good',
    warnings: [],
    items: [
      x('Adjustable wrench', { category: 'tool', size_text: '10 in' }),
      x('Screwdriver set', { brand: 'Craftsman', category: 'tool', unit: 'set' }),
      x('Multimeter', { brand: 'Fluke', category: 'tool', part_number: '101' }),
      x('Duct tape', { brand: '3M', category: 'other', quantity: 2, unit: 'roll' }),
      x('Zip ties', { category: 'fastener', unit: 'bag' }),
      x('Socket set', { brand: 'GearWrench', category: 'tool', unit: 'set', size_text: '3/8 in drive' }),
      x('Headlamp', { brand: 'Black Diamond', category: 'electrical', confidence: 0.77 }),
    ],
  },
  parts: {
    scene_summary: 'Spares bin in the engine room.',
    image_quality: 'partial',
    warnings: ['Bottom of the bin is in shadow; some small parts may be missed.'],
    items: [
      x('Raw water impeller', { brand: 'Jabsco', category: 'spare_part', part_number: '1210-0001' }),
      x('Oil filter', { brand: 'Mercury', category: 'spare_part', quantity: 2, part_number: '35-866340Q03' }),
      x('Fuel filter element', { brand: 'Racor', category: 'spare_part', quantity: 3, part_number: 'R12T' }),
      x('ATC blade fuses 15A', { category: 'electrical', unit: 'box', size_text: '15 A' }),
      x('Spark plugs', { brand: 'NGK', category: 'spare_part', quantity: 4, part_number: 'BKR6E', confidence: 0.82 }),
      x('Gear lube', { brand: 'Quicksilver', category: 'fluid', unit: 'bottle', size_text: '1 qt' }),
    ],
  },
  general: {
    scene_summary: 'Cockpit locker with safety gear.',
    image_quality: 'good',
    warnings: [],
    items: [
      x('Life jackets', { brand: 'Onyx', category: 'safety', quantity: 6, quantity_is_estimate: true }),
      x('Signal flares', { brand: 'Orion', category: 'safety', unit: 'pack', expiry_date: '2027-02-28' }),
      x('Fire extinguisher', { brand: 'Kidde', category: 'safety', size_text: '2-B:C' }),
      x('First aid kit', { category: 'safety' }),
      x('Dock lines', { category: 'other', quantity: 4 }),
      x('Boat hook', { category: 'other', confidence: 0.8 }),
      x('Air horn', { brand: 'Seachoice', category: 'safety', confidence: 0.66 }),
    ],
  },
};
