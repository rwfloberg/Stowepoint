import { seedDemo } from '../src/db/seed';
import { describeWhere, matchShoppingList, parseShoppingList } from '../src/domain/shoppingMatch';
import { testRepo } from './helpers/nodeDriver';

describe('parseShoppingList', () => {
  it('splits lines and commas, strips bullets, reads quantities', () => {
    expect(parseShoppingList('- Ketchup\n2x beer, ice;AA batteries x 2\n• hot sauce\n\n')).toEqual([
      { raw: '- Ketchup', query: 'Ketchup', wantedQty: null },
      { raw: '2x beer', query: 'beer', wantedQty: 2 },
      { raw: 'ice', query: 'ice', wantedQty: null },
      { raw: 'AA batteries x 2', query: 'AA batteries', wantedQty: 2 },
      { raw: '• hot sauce', query: 'hot sauce', wantedQty: null },
    ]);
  });
  it('drops lines that are only filler', () => {
    expect(parseShoppingList('the, a bottle of')).toEqual([]);
  });
});

describe('matchShoppingList (acceptance: shopping mode)', () => {
  it('finds ketchup on the boat and reports absent items as not found', async () => {
    const { repo } = await testRepo();
    await seedDemo(repo);
    const boat = (await repo.listLocationSummaries()).find((l) => l.kind === 'boat')!;
    const items = await repo.listItemsWithPlace(boat.id);
    const [ketchup, caviar, impeller] = matchShoppingList('ketchup\ncaviar\nimpeller', items);

    expect(ketchup!.status).toBe('have');
    expect(ketchup!.matches[0]).toMatchObject({ locationName: 'Sea Ray Sundancer', zoneName: 'Galley fridge', brand: 'Heinz' });
    expect(ketchup!.totalQuantity).toBe(1);
    expect(caviar!.status).toBe('none');
    expect(impeller!.status).toBe('have');
    expect(impeller!.totalQuantity).toBe(2);
  });

  it('flags items you have but ran out of', async () => {
    const { repo } = await testRepo();
    await seedDemo(repo);
    const all = await repo.listItemsWithPlace();
    const limes = all.find((i) => i.name === 'Limes')!;
    await repo.setQuantity(limes.id, 0);
    const [m] = matchShoppingList('limes', await repo.listItemsWithPlace());
    expect(m!.status).toBe('out');
  });
});

describe('describeWhere', () => {
  it('breaks totals down by place when checking everywhere, by zone otherwise', async () => {
    const { repo } = await testRepo();
    await seedDemo(repo);
    const [ketchup] = matchShoppingList('ketchup', await repo.listItemsWithPlace());
    expect(describeWhere(ketchup!, true)).toBe('Sea Ray Sundancer 1 · Winnebago View 1');
    const boat = (await repo.listLocationSummaries()).find((l) => l.kind === 'boat')!;
    const [onBoat] = matchShoppingList('ketchup', await repo.listItemsWithPlace(boat.id));
    expect(describeWhere(onBoat!, false)).toBe('1 bottle · Galley fridge');
  });
});
