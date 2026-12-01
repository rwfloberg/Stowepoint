import { nameSimilarity, normalizeName, normalizeTokens, sameBrand, singularize } from '../src/domain/normalize';

describe('singularize', () => {
  it.each([
    ['batteries', 'battery'],
    ['tomatoes', 'tomato'],
    ['boxes', 'box'],
    ['limes', 'lime'],
    ['glass', 'glass'],
    ['pliers', 'pliers'],
    ['bus', 'bus'],
    ['gas', 'gas'],
  ])('%s -> %s', (input, expected) => expect(singularize(input)).toBe(expected));
});

describe('normalizeName', () => {
  it('lowercases, strips punctuation and packaging words', () => {
    expect(normalizeName('A Bottle of Ketchup!')).toBe('ketchup');
    expect(normalizeName('Heinz® Tomato-Ketchup')).toBe('heinz tomato ketchup');
    expect(normalizeName('Crème fraîche')).toBe('creme fraiche');
  });
  it('keeps part numbers searchable', () => {
    expect(normalizeTokens('Racor R12T')).toEqual(['racor', 'r12t']);
    expect(normalizeTokens('1210-0001')).toEqual(['1210', '0001']);
  });
});

describe('nameSimilarity', () => {
  it('matches exact and plural forms', () => {
    expect(nameSimilarity('Lime', 'limes')).toBe(1);
  });
  it('treats containment as a strong match', () => {
    expect(nameSimilarity('ketchup', 'tomato ketchup')).toBeGreaterThanOrEqual(0.85);
  });
  it('handles prefixes like mayo / mayonnaise', () => {
    expect(nameSimilarity('mayo', 'mayonnaise')).toBeGreaterThanOrEqual(0.85);
  });
  it('scores unrelated products low', () => {
    expect(nameSimilarity('ketchup', 'beer')).toBe(0);
    expect(nameSimilarity('oil filter', 'fuel filter element')).toBeLessThan(0.6);
  });
});

describe('sameBrand', () => {
  it('is null when either side is unknown', () => {
    expect(sameBrand(null, 'Heinz')).toBeNull();
  });
  it('compares normalized brands', () => {
    expect(sameBrand('HEINZ', 'heinz')).toBe(true);
    expect(sameBrand('Heinz', 'Hunts')).toBe(false);
  });
});
