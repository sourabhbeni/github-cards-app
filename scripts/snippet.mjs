// Print a profile-README snippet for the configured CARD_MODE.
//
//   CARD_MODE=local  (default) -> ./cards/*.svg committed in the profile repo.
//                                 Fastest: GitHub serves them directly, no
//                                 camo proxy. Refresh the files periodically
//                                 (e.g. a daily GitHub Action curling /api/*).
//   CARD_MODE=camo             -> live ${CARD_BASE_URL}/api/*.svg URLs, e.g.
//                                 https://cards.beniwal.me/api/hero.svg
//                                 GitHub proxies external images through
//                                 camo.githubusercontent.com.
//
// Config comes from the environment, falling back to a local .env file:
//   CARD_MODE=local|camo
//   CARD_BASE_URL=https://cards.example.com   (camo mode only)
//
// Usage: npm run snippet > snippet.md
//        CARD_MODE=camo CARD_BASE_URL=https://cards.beniwal.me npm run snippet
import { readFileSync } from 'node:fs';

function fromDotEnv() {
  const out = {};
  try {
    for (const line of readFileSync(new URL('../.env', import.meta.url), 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (m && !line.trimStart().startsWith('#')) out[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  } catch { /* no .env file: environment / defaults only */ }
  return out;
}

const env = { ...fromDotEnv(), ...process.env };
const mode = (env.CARD_MODE || 'local').toLowerCase();
if (mode !== 'local' && mode !== 'camo') {
  console.error(`CARD_MODE must be "local" or "camo", got "${env.CARD_MODE}"`);
  process.exit(1);
}
const base = (env.CARD_BASE_URL || 'https://cards.example.com').replace(/\/+$/, '');

const cards = [
  ['Hero', 'hero'],
  ['Profile views', 'views'],
  ['Trophies', 'trophy'],
  ['GitHub stats', 'stats'],
  ['Top languages', 'langs'],
  ['Streak', 'streak'],
  ['Recent activity', 'activity'],
  ['Weather', 'weather'],
  ['Pixel cat', 'cat'],
];
const url = name => mode === 'camo' ? `${base}/api/${name}.svg` : `./cards/${name}.svg`;
const img = ([alt, name]) => `![${alt}](${url(name)})`;

console.log(mode === 'camo'
  ? `<!-- CARD_MODE=camo: live cards from ${base}, proxied by GitHub camo.
     If images break ("Cannot proxy the given URL"), set CARD_MODE=local,
     commit the SVGs under cards/, and regenerate with: npm run snippet -->`
  : `<!-- CARD_MODE=local: SVGs committed in this repo under cards/.
     GitHub serves them directly (fast, no camo proxy). Refresh them
     periodically, e.g. a daily GitHub Action curling your /api/*.svg
     endpoints. For live cards instead, set CARD_MODE=camo and
     CARD_BASE_URL in .env, then regenerate with: npm run snippet -->`);
console.log('');
console.log(img(cards[0]));
console.log('');
console.log(cards.slice(1, 3).map(img).join('\n'));
console.log('');
console.log(cards.slice(3, 5).map(img).join('\n'));
console.log('');
console.log(cards.slice(5, 7).map(img).join('\n'));
console.log('');
console.log(img(cards[7]));
console.log('');
console.log(img(cards[8]));
