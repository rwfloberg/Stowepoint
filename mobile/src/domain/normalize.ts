/**
 * Name normalization and fuzzy matching shared by search, scan diffing and
 * shopping mode. Pure functions — unit tested in __tests__/normalize.test.ts.
 */

/** Words that describe packaging or filler rather than the product itself. */
const STOPWORDS = new Set([
  'a',
  'an',
  'the',
  'of',
  'and',
  'for',
  'with',
  'some',
  'bottle',
  'bottles',
  'can',
  'cans',
  'jar',
  'jars',
  'box',
  'boxes',
  'bag',
  'bags',
  'pack',
  'packs',
  'carton',
  'cartons',
  'tub',
  'tube',
  'container',
]);

/** Words that keep their trailing "s". */
const KEEP_S = new Set(['glass', 'gas', 'bus', 'lens', 'hummus', 'asparagus', 'swiss', 'chips', 'jeans', 'pliers', 'scissors', 'tongs']);

export function singularize(word: string): string {
  if (word.length <= 3 || KEEP_S.has(word)) return word;
  if (word.endsWith('ies')) return word.slice(0, -3) + 'y';
  if (word.endsWith('oes')) return word.slice(0, -2);
  if (/(ss|sh|ch|x|z)es$/.test(word)) return word.slice(0, -2);
  if (word.endsWith('ss') || word.endsWith('us') || word.endsWith('is')) return word;
  if (word.endsWith('s')) return word.slice(0, -1);
  return word;
}

/** Lowercase, strip accents/punctuation, singularize, drop stopwords. */
export function normalizeTokens(input: string): string[] {
  const cleaned = input
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  if (!cleaned) return [];
  return cleaned
    .split(' ')
    .filter((t) => t && !STOPWORDS.has(t))
    .map(singularize);
}

export function normalizeName(input: string): string {
  return normalizeTokens(input).join(' ');
}

/**
 * Similarity in [0, 1] between two product names.
 * Token Jaccard, boosted when one name's tokens are contained in the other's
 * ("ketchup" vs "tomato ketchup"), and for prefix matches ("mayo" vs "mayonnaise").
 */
export function nameSimilarity(a: string, b: string): number {
  const ta = new Set(normalizeTokens(a));
  const tb = new Set(normalizeTokens(b));
  if (ta.size === 0 || tb.size === 0) return 0;

  let shared = 0;
  for (const t of ta) {
    if (tb.has(t) || [...tb].some((u) => prefixMatch(t, u))) shared++;
  }
  const union = ta.size + tb.size - shared;
  const jaccard = shared / union;
  const containment = shared / Math.min(ta.size, tb.size);
  return Math.max(jaccard, containment === 1 ? 0.85 : containment * 0.6);
}

function prefixMatch(a: string, b: string): boolean {
  if (a === b) return true;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  return short.length >= 4 && long.startsWith(short);
}

export function sameBrand(a: string | null | undefined, b: string | null | undefined): boolean | null {
  if (!a || !b) return null;
  return normalizeName(a) === normalizeName(b);
}
