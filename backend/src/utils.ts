import FuzzySet from 'fuzzyset.js';

export function tokenize(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

export function matchScore(a: string, b: string) {
  const set = FuzzySet([a.toLowerCase()]);
  const res = set.get(b.toLowerCase());
  if (!res || res.length === 0) return 0;
  return res[0][0];
}

export function parsePrice(raw: string, priceRegex?: string) {
  if (!raw) return null;
  let text = raw.trim();
  let rx = priceRegex ? new RegExp(priceRegex) : /([€$₹£]|USD)\s*([0-9.,]+)/;
  const m = text.match(rx);
  if (!m) return null;
  // currency
  let currency = '$';
  if (m[1]) {
    currency = m[1];
  }
  let num = parseFloat(m[2].replace(/,/g, ''));
  if (isNaN(num)) return null;
  // normalize to USD with static map
  const map: Record<string, number> = { '$': 1, 'USD': 1, '€': 1.05, '£': 1.25, '₹': 0.012 };
  const factor = map[currency] ?? 1;
  return { price: num * factor, currency: currency };
}
