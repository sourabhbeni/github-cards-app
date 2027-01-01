import assert from 'node:assert';
import { handle } from '../src/core.js';

const mem = new Map();
const store = { get: async k => mem.get(k) ?? null, set: async (k, v) => mem.set(k, v) };
const today = new Date().toISOString();
const mockFetch = async url => {
  const j = o => ({ ok: true, status: 200, json: async () => o });
  if (url.includes('/users/octocat/repos')) return j([
    { name: 'demo-repo', fork: false, language: 'JavaScript', size: 900, stargazers_count: 12, forks_count: 2, pushed_at: today },
    { name: 'other-repo', fork: false, language: 'Python', size: 600, stargazers_count: 3, forks_count: 1, pushed_at: today }]);
  if (url.includes('/events/public')) return j([{ type: 'PushEvent', created_at: today }]);
  if (url.includes('/users/octocat')) return j({ login: 'octocat', public_repos: 42, followers: 6, following: 3, location: 'San Francisco', name: 'The Octocat', blog: 'https://github.blog', public_gists: 8, created_at: '2019-01-01T00:00:00Z' });
  if (url.includes('open-meteo')) return j({ current: { temperature_2m: 61, apparent_temperature: 60, relative_humidity_2m: 70, weather_code: 3, wind_speed_10m: 5 } });
  throw new Error('unexpected ' + url);
};
const testEnv = { WEATHER_LAT: '37.7749', WEATHER_LON: '-122.4194', WEATHER_CITY: 'San Francisco, California' };
const get = (p, fetchFn = mockFetch, env = testEnv) => handle(new Request('http://x' + p), env, store, fetchFn);

for (const p of ['/api/hero','/api/views','/api/trophy','/api/stats','/api/langs','/api/streak','/api/weather','/api/activity','/api/cat','/api/room']) {
  const r = await get(p); const body = await r.text();
  assert.equal(r.status, 200, p);
  assert.match(r.headers.get('content-type'), /image\/svg\+xml/, p);
  assert.ok(body.startsWith('<svg') && body.endsWith('</svg>'), p);
  assert.ok(!body.includes('<script'), p);
  console.log('ok', p, r.headers.get('x-data-state'), r.headers.get('cache-control'));
}
// views increments and persists in store
const v2 = await (await get('/api/views')).text();
assert.ok(v2.includes('>2<'), 'second view = 2');
const vNo = await (await get('/api/views?count=false')).text();
assert.ok(vNo.includes('>2<'), 'count=false does not increment');
// stats contain real mocked numbers, langs percentages
assert.ok((await (await get('/api/stats')).text()).includes('42'));
assert.ok((await (await get('/api/langs')).text()).includes('JavaScript'));
// stale fallback: expire cache, GitHub now 403 rate-limited
const cached = JSON.parse(mem.get('github:octocat:v1')); cached.ts = 0; mem.set('github:octocat:v1', JSON.stringify(cached));
const limited = async () => ({ ok: false, status: 403, json: async () => ({}) });
const stale = await get('/api/stats', limited);
assert.equal(stale.headers.get('x-data-state'), 'stale');
assert.ok((await stale.text()).includes('42'), 'stale data served');
// placeholder when no cache + failure (fresh store)
const empty = { get: async () => null, set: async () => {} };
const ph = await handle(new Request('http://x/api/stats'), testEnv, empty, limited);
assert.equal(ph.headers.get('x-data-state'), 'placeholder');
assert.equal(ph.status, 200);
assert.ok((await (await get('/api/room')).text()).includes('demo-repo'), 'room monitor lists repos');
assert.ok((await (await get('/api/room.svg')).text()).includes('61°F'), 'room window shows weather');
assert.ok((await (await get('/api/hero')).text()).includes('The Octocat'), 'hero name from GitHub API');
assert.ok((await (await get('/api/stats')).text()).includes('PUBLIC GISTS'), 'stats gists from API, no hardcoded status');
assert.ok(!(await (await get('/api/stats')).text()).includes('building'), 'no hardcoded building status');
console.log('ALL TESTS PASS');
