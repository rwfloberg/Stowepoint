import { buildApplyPlan, emptyReviewState } from '../src/domain/applyScan';
import { diffScan } from '../src/domain/diff';
import { MIGRATIONS, SCHEMA_VERSION, migrate } from '../src/db/migrations';
import { DEMO_ITEM_COUNT, seedDemo } from '../src/db/seed';
import { MOCK_RESULTS } from '../src/scan/mockFixtures';
import { nodeDriver, testRepo } from './helpers/nodeDriver';

describe('migrations', () => {
  it('migrates a fresh database to the latest version and is idempotent', async () => {
    const db = nodeDriver();
    expect(await migrate(db)).toBe(MIGRATIONS.length);
    expect(await migrate(db)).toBe(MIGRATIONS.length);
    const v = await db.first<{ user_version: number }>('PRAGMA user_version');
    expect(v?.user_version).toBe(SCHEMA_VERSION);
  });
});

describe('Repository', () => {
  it('creates and lists places, zones and items with counts', async () => {
    const { repo } = await testRepo();
    const loc = await repo.createLocation({ name: '  Sea Ray ', kind: 'boat' });
    const zone = await repo.createZone({ locationId: loc.id, name: 'Fridge', defaultMode: 'food' });
    await repo.createItem({ zoneId: zone.id, name: 'Ketchup', brand: 'Heinz', quantity: 2 });
    await repo.createItem({ zoneId: zone.id, name: 'Beer', quantity: 6, unit: 'can' });

    const [summary] = await repo.listLocationSummaries();
    expect(summary).toMatchObject({ name: 'Sea Ray', itemCount: 2, zoneCount: 1 });
    const items = await repo.listItems(zone.id);
    expect(items.map((i) => i.name)).toEqual(['Beer', 'Ketchup'].sort());
    expect(items.every((i) => i.dirty && i.locationId === loc.id)).toBe(true);
  });

  it('soft-deletes and restores an item exactly (undo)', async () => {
    const { repo } = await testRepo();
    const loc = await repo.createLocation({ name: 'RV', kind: 'rv' });
    const zone = await repo.createZone({ locationId: loc.id, name: 'Bay', defaultMode: 'tools' });
    const created = await repo.createItem({ zoneId: zone.id, name: 'Sewer hose', sizeText: '20 ft' });
    const snapshot = await repo.deleteItem(created.id);
    expect(await repo.getItem(created.id)).toBeNull();
    await repo.restoreItem(snapshot!);
    expect(await repo.getItem(created.id)).toMatchObject({ name: 'Sewer hose', sizeText: '20 ft', deletedAt: null });
  });

  it('searches name, brand and part number across places', async () => {
    const { repo } = await testRepo();
    await seedDemo(repo);
    expect((await repo.searchItems('ketchup')).map((i) => i.locationName).sort()).toEqual(['Sea Ray Sundancer', 'Winnebago View']);
    expect((await repo.searchItems('heinz')).length).toBe(2);
    expect((await repo.searchItems('R12T'))[0]).toMatchObject({ name: 'Fuel filter element', zoneName: 'Engine room spares' });
    expect((await repo.searchItems('1210-0001'))[0]?.name).toBe('Raw water impeller');
    expect(await repo.searchItems('caviar')).toEqual([]);
    expect(await repo.searchItems('   ')).toEqual([]);
  });

  it('escapes LIKE wildcards in search', async () => {
    const { repo } = await testRepo();
    await seedDemo(repo);
    expect(await repo.searchItems('%')).toEqual([]);
  });

  it('seeds the demo dataset', async () => {
    const { repo } = await testRepo();
    await seedDemo(repo);
    const stats = await repo.stats();
    expect(stats).toMatchObject({ locations: 3, items: DEMO_ITEM_COUNT });
    expect(DEMO_ITEM_COUNT).toBeGreaterThanOrEqual(55);
  });

  it('applies a reviewed scan atomically and undoes it to the exact prior state', async () => {
    const { repo, advance } = await testRepo();
    await seedDemo(repo);
    const boat = (await repo.listLocationSummaries()).find((l) => l.kind === 'boat')!;
    const fridge = (await repo.listZoneSummaries(boat.id)).find((z) => z.name === 'Galley fridge')!;
    const zone = (await repo.getZone(fridge.id))!;
    const before = await repo.listItems(zone.id);

    advance(60_000);
    const scan = await repo.createScan({ zoneId: zone.id, mode: 'food', photoUri: 'x', photoWidth: 1, photoHeight: 1 });
    await repo.updateScan(scan.id, { status: 'review' });
    const diff = diffScan(before, MOCK_RESULTS.food.items);
    const review = emptyReviewState();
    const mayo = diff.notSeen.find((n) => n.item.name === 'Mayonnaise')!;
    review.removeNotSeen.add(mayo.item.id);
    const hummus = diff.added.find((a) => a.extracted.name === 'Hummus')!;
    review.rejected.add(hummus.key);

    const plan = buildApplyPlan({ scanId: scan.id, zone, diff, review, now: repo.now(), newId: repo.newId });
    await repo.applyScan(scan.id, zone.id, plan);

    const after = await repo.listItems(zone.id);
    expect(after.find((i) => i.name === 'Ketchup')?.quantity).toBe(2);
    expect(after.find((i) => i.name === 'Beer')?.quantity).toBe(9);
    expect(after.some((i) => i.name === 'Salsa')).toBe(true);
    expect(after.some((i) => i.name === 'Hummus')).toBe(false);
    expect(after.some((i) => i.name === 'Mayonnaise')).toBe(false);
    expect((await repo.getZone(zone.id))?.lastScanId).toBe(scan.id);
    expect((await repo.getScan(scan.id))?.status).toBe('applied');

    advance(60_000);
    expect(await repo.undoScan(scan.id)).toBe(true);
    const restored = await repo.listItems(zone.id);
    const strip = ({ updatedAt: _u, dirty: _d, ...rest }: (typeof before)[number]) => rest;
    expect(restored.map(strip)).toEqual(before.map(strip));
    expect((await repo.getScan(scan.id))?.status).toBe('undone');
    expect((await repo.getZone(zone.id))?.lastScanId).toBeNull();
    expect(await repo.undoScan(scan.id)).toBe(false);
  });

  it('rolls back a failed transaction', async () => {
    const { repo } = await testRepo();
    const loc = await repo.createLocation({ name: 'Cabin', kind: 'cabin' });
    await expect(
      repo.db.transaction(async () => {
        await repo.createZone({ locationId: loc.id, name: 'Pantry', defaultMode: 'food' });
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect(await repo.listZoneSummaries(loc.id)).toEqual([]);
  });

  it('stores settings and shopping list items, and wipes everything', async () => {
    const { repo } = await testRepo();
    await repo.setSetting('k', { a: 1 });
    expect(await repo.getSetting('k', null)).toEqual({ a: 1 });
    const row = await repo.addShopping('2x Beer', null);
    await repo.setShoppingChecked(row.id, true);
    expect((await repo.listShopping())[0]).toMatchObject({ text: '2x Beer', checked: true });
    await repo.wipeAll();
    expect(await repo.listShopping()).toEqual([]);
    expect(await repo.getSetting('k', 'gone')).toBe('gone');
  });
});
