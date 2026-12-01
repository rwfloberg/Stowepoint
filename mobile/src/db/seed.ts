/**
 * Demo inventory: a boat, an RV and a cabin. Used by onboarding ("Load demo"),
 * web screenshots and tests. Mirrors the mock recognizer's fixtures so a demo
 * scan of the boat fridge produces a realistic diff.
 */
import type { ItemInput, LocationKind, ScanMode } from '../domain/types';
import type { Repository } from './repository';

type SeedItem = Omit<ItemInput, 'zoneId'>;

interface SeedZone {
  name: string;
  mode: ScanMode;
  scannedDaysAgo: number | null;
  items: SeedItem[];
}

interface SeedLocation {
  name: string;
  kind: LocationKind;
  zones: SeedZone[];
}

const i = (name: string, rest: Partial<SeedItem> = {}): SeedItem => ({ name, ...rest });

export const DEMO: SeedLocation[] = [
  {
    name: 'Sea Ray Sundancer',
    kind: 'boat',
    zones: [
      {
        name: 'Galley fridge',
        mode: 'food',
        scannedDaysAgo: 4,
        items: [
          i('Ketchup', { brand: 'Heinz', category: 'condiment', unit: 'bottle', sizeText: '20 oz', fillLevel: 'half' }),
          i('Dijon mustard', { brand: 'Grey Poupon', category: 'condiment', unit: 'jar' }),
          i('Mayonnaise', { brand: "Hellmann's", category: 'condiment', unit: 'jar', fillLevel: 'low' }),
          i('Beer', { brand: 'Modelo', category: 'beverage', quantity: 6, unit: 'can', sizeText: '12 oz' }),
          i('Sparkling water', { brand: 'LaCroix', category: 'beverage', quantity: 4, unit: 'can' }),
          i('Eggs', { category: 'food', quantity: 1, unit: 'box', sizeText: 'dozen' }),
          i('Butter', { brand: 'Kerrygold', category: 'food' }),
          i('Cheddar cheese', { brand: 'Tillamook', category: 'food', unit: 'pack' }),
          i('Limes', { category: 'food', quantity: 3 }),
          i('Hot sauce', { brand: 'Cholula', category: 'condiment', unit: 'bottle' }),
        ],
      },
      {
        name: 'Galley lockers',
        mode: 'food',
        scannedDaysAgo: 4,
        items: [
          i('Coffee', { brand: 'Peet’s', category: 'food', unit: 'bag', sizeText: '12 oz' }),
          i('Paper towels', { brand: 'Bounty', category: 'cleaning', quantity: 2, unit: 'roll' }),
          i('Tortilla chips', { brand: 'Tostitos', category: 'food', unit: 'bag' }),
          i('Peanut butter', { brand: 'Jif', category: 'food', unit: 'jar' }),
          i('Trash bags', { category: 'cleaning', unit: 'box' }),
        ],
      },
      {
        name: 'Engine room spares',
        mode: 'parts',
        scannedDaysAgo: 38,
        items: [
          i('Raw water impeller', { brand: 'Jabsco', category: 'spare_part', quantity: 2, partNumber: '1210-0001', notes: 'Fits port & stbd raw water pumps' }),
          i('Oil filter', { brand: 'Mercury', category: 'spare_part', quantity: 2, partNumber: '35-866340Q03' }),
          i('Fuel filter element', { brand: 'Racor', category: 'spare_part', quantity: 3, partNumber: 'R12T' }),
          i('ATC blade fuses 15A', { category: 'electrical', unit: 'box', sizeText: '15 A' }),
          i('Serpentine belt', { brand: 'Gates', category: 'spare_part', partNumber: 'K060565' }),
          i('Hose clamps', { category: 'fastener', unit: 'set', sizeText: 'assorted' }),
          i('Shaft zinc anode', { category: 'spare_part', quantity: 2, sizeText: '1 1/4 in' }),
        ],
      },
      {
        name: 'Lazarette',
        mode: 'tools',
        scannedDaysAgo: 38,
        items: [
          i('Adjustable wrench', { category: 'tool', sizeText: '10 in' }),
          i('Screwdriver set', { brand: 'Craftsman', category: 'tool', unit: 'set' }),
          i('Multimeter', { brand: 'Fluke', category: 'tool', partNumber: '101' }),
          i('Duct tape', { brand: '3M', category: 'other', unit: 'roll' }),
          i('Zip ties', { category: 'fastener', unit: 'bag' }),
          i('Penetrating oil', { brand: 'WD-40', category: 'fluid', unit: 'can' }),
        ],
      },
      {
        name: 'Cockpit locker',
        mode: 'general',
        scannedDaysAgo: 120,
        items: [
          i('Life jackets', { brand: 'Onyx', category: 'safety', quantity: 6 }),
          i('Signal flares', { brand: 'Orion', category: 'safety', unit: 'pack', expiryDate: '2027-02-28' }),
          i('Fire extinguisher', { brand: 'Kidde', category: 'safety', sizeText: '2-B:C', expiryDate: '2029-06-01' }),
          i('First aid kit', { category: 'safety' }),
          i('Dock lines', { category: 'other', quantity: 4, sizeText: '1/2 in x 25 ft' }),
        ],
      },
    ],
  },
  {
    name: 'Winnebago View',
    kind: 'rv',
    zones: [
      {
        name: 'Fridge',
        mode: 'food',
        scannedDaysAgo: 45,
        items: [
          i('Ketchup', { brand: 'Heinz', category: 'condiment', unit: 'bottle', fillLevel: 'full' }),
          i('Milk', { brand: 'Horizon', category: 'beverage', unit: 'each', sizeText: 'half gallon', expiryDate: '2026-12-08' }),
          i('Orange juice', { brand: 'Tropicana', category: 'beverage', unit: 'bottle' }),
          i('Greek yogurt', { brand: 'Fage', category: 'food', quantity: 4 }),
          i('Bacon', { category: 'food', unit: 'pack' }),
          i('Salsa', { brand: 'Frontera', category: 'condiment', unit: 'jar' }),
        ],
      },
      {
        name: 'Basement bay',
        mode: 'tools',
        scannedDaysAgo: 45,
        items: [
          i('Sewer hose', { brand: 'Camco', category: 'other', sizeText: '20 ft' }),
          i('Leveling blocks', { brand: 'Lynx', category: 'other', unit: 'set' }),
          i('Water pressure regulator', { brand: 'Camco', category: 'spare_part' }),
          i('Tire pressure gauge', { category: 'tool' }),
          i('30A to 15A adapter', { category: 'electrical' }),
          i('Drinking water hose', { category: 'other', sizeText: '25 ft' }),
        ],
      },
      {
        name: 'Bathroom cabinet',
        mode: 'general',
        scannedDaysAgo: 45,
        items: [
          i('RV toilet paper', { brand: 'Thetford', category: 'toiletry', quantity: 8, unit: 'roll' }),
          i('Holding tank treatment', { brand: 'Thetford Aqua-Kem', category: 'cleaning', unit: 'pack' }),
          i('Shampoo', { category: 'toiletry', unit: 'bottle' }),
          i('Sunscreen', { brand: 'Banana Boat', category: 'toiletry', unit: 'bottle', sizeText: 'SPF 50', expiryDate: '2027-05-01' }),
        ],
      },
    ],
  },
  {
    name: 'Lake cabin',
    kind: 'cabin',
    zones: [
      {
        name: 'Pantry',
        mode: 'food',
        scannedDaysAgo: 12,
        items: [
          i('Spaghetti', { brand: 'Barilla', category: 'food', quantity: 3, unit: 'box' }),
          i('Olive oil', { brand: 'California Olive Ranch', category: 'food', unit: 'bottle', fillLevel: 'half' }),
          i('Crushed tomatoes', { brand: 'Muir Glen', category: 'food', quantity: 4, unit: 'can' }),
          i('Coffee', { brand: 'Stumptown', category: 'food', unit: 'bag' }),
          i('Maple syrup', { category: 'condiment', unit: 'bottle' }),
          i('Pancake mix', { brand: 'Krusteaz', category: 'food', unit: 'box' }),
        ],
      },
      {
        name: 'Garage workbench',
        mode: 'tools',
        scannedDaysAgo: 12,
        items: [
          i('Cordless drill', { brand: 'DeWalt', category: 'tool', partNumber: 'DCD771' }),
          i('AA batteries', { brand: 'Duracell', category: 'electrical', quantity: 1, unit: 'pack', sizeText: '24 ct' }),
          i('Chainsaw bar oil', { brand: 'Stihl', category: 'fluid', unit: 'bottle' }),
          i('Hammer', { category: 'tool' }),
          i('Wood screws', { category: 'fastener', unit: 'box', sizeText: '#8 x 2 in' }),
        ],
      },
      {
        name: 'Linen closet',
        mode: 'general',
        scannedDaysAgo: null,
        items: [
          i('Queen sheet sets', { category: 'linen', quantity: 3, unit: 'set' }),
          i('Bath towels', { category: 'linen', quantity: 8 }),
          i('Beach towels', { category: 'linen', quantity: 6 }),
        ],
      },
    ],
  },
];

const DAY = 86_400_000;

export async function seedDemo(repo: Repository, nowMs: number = Date.now()): Promise<void> {
  for (const loc of DEMO) {
    const location = await repo.createLocation({ name: loc.name, kind: loc.kind });
    for (const z of loc.zones) {
      const zone = await repo.createZone({ locationId: location.id, name: z.name, defaultMode: z.mode });
      const seenAt = z.scannedDaysAgo === null ? null : new Date(nowMs - z.scannedDaysAgo * DAY).toISOString();
      for (const item of z.items) {
        const created = await repo.createItem({ ...item, zoneId: zone.id, source: 'scan', confidence: 0.95 });
        if (seenAt) await repo.db.run('UPDATE items SET last_seen_at = ? WHERE id = ?', [seenAt, created.id]);
      }
      if (seenAt) await repo.db.run('UPDATE zones SET last_scanned_at = ? WHERE id = ?', [seenAt, zone.id]);
    }
  }
  for (const line of DEMO_SHOPPING) await repo.addShopping(line, null);
}

export const DEMO_SHOPPING = ['Ketchup', '2x beer', 'Ice', 'Sunscreen', 'AA batteries', 'Charcoal', 'Spark plugs'];

export const DEMO_ITEM_COUNT = DEMO.reduce((n, l) => n + l.zones.reduce((m, z) => m + z.items.length, 0), 0);
