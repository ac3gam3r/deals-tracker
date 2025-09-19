import { parsePrice, matchScore } from './utils';

// Basic tests - run with node --test
if (import.meta.url === `file://${process.argv[1]}`) {
  console.log('Run tests via `node --test`');
}

// Simple assertions
const p = parsePrice('$1,299.99');
if (!p || Math.abs((p.price ?? 0) - 1299.99) > 0.01) throw new Error('parsePrice failed');
const s = matchScore('Samsung Galaxy S25', 'Samsung Galaxy S25 Ultra');
if (!(s > 0)) throw new Error('matchScore failed');
