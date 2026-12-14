// The name box only takes a simple woman's first name. The list (about 15,500 names, from the open
// gender-guesser name dictionary, women's names only, unisex and men's names left out, plus a short
// blocklist of words and brands) loads the first time the name step opens.
let names: Set<string> | null = null;
let loading: Promise<Set<string>> | null = null;

export function loadNames(): Promise<Set<string>> {
  if (names) return Promise.resolve(names);
  loading ??= import('./women-names.txt?raw').then((m) => (names = new Set(m.default.split('\n').filter(Boolean))));
  return loading;
}

const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** True when every part of the name ("Mary Kate", "Anne-Marie") is a woman's first name. */
export async function isWomansName(raw: string): Promise<boolean> {
  const n = plain(raw);
  if (!n) return true; // empty means Alicia
  const list = await loadNames();
  if (list.has(n)) return true;
  const parts = n.split(/[\s-]+/).filter(Boolean);
  return parts.length > 1 && parts.length <= 2 && parts.every((p) => list.has(p));
}

export const NAME_PICKS = ['Alicia', 'Nia', 'Sally'];
