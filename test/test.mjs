import assert from 'node:assert';
import { handle } from '../src/core.js';

const mem = new Map();
const store = { get: async k => mem.get(k) ?? null, set: async (k, v) => mem.set(k, v) };
const today = new Date().toISOString();
const yesterday = new Date(Date.now() - 864e5).toISOString();
const mockFetch = async url => {
  const j = o => ({ ok: true, status: 200, json: async () => o });
  if (url.includes('/graphql')) return j({ data: { user: { contributionsCollection: { contributionCalendar: {
    totalContributions: 9,
    weeks: [{ contributionDays: [
      { date: yesterday.slice(0, 10), contributionCount: 2 },
      { date: today.slice(0, 10), contributionCount: 7 }] }] } } } } });
  if (url.includes('/users/octocat/repos')) return j([
    { name: 'demo-repo', fork: false, language: 'JavaScript', size: 900, stargazers_count: 12, forks_count: 2, pushed_at: today },
    { name: 'other-repo', fork: false, language: 'Python', size: 600, stargazers_count: 3, forks_count: 1, pushed_at: today }]);
  if (url.includes('/events/public')) return j([
    { type: 'PushEvent', created_at: today, payload: { size: 3 } },
    { type: 'PushEvent', created_at: yesterday, payload: { commits: [{}, {}] } }]);
  if (url.includes('/users/sourabhbeni/repos')) return j([]);
  if (url.includes('/users/sourabhbeni')) return j({ login: 'sourabhbeni', public_repos: 77, followers: 6, following: 3, location: 'Irvine, California', name: 'SAURABH', blog: 'https://beniwal.me', public_gists: 0, created_at: '2018-01-01T00:00:00Z' });
  if (url.includes('/users/octocat')) return j({ login: 'octocat', public_repos: 42, followers: 6, following: 3, location: 'San Francisco', name: 'The Octocat', company: '@github', blog: 'https://github.blog', public_gists: 8, created_at: '2019-01-01T00:00:00Z' });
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
const cached = JSON.parse(mem.get('github:octocat:v2')); cached.ts = 0; mem.set('github:octocat:v2', JSON.stringify(cached));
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
// contributions heatmap on room monitor: approx from public pushes (3+2 commits)
const roomApprox = await (await get('/api/room.svg')).text();
assert.ok(roomApprox.includes('Contributions'), 'room monitor has contributions');
assert.ok(roomApprox.includes('5 total · 2d streak') && roomApprox.includes('approx. public pushes'), 'approx total/streak labelled');
assert.equal((roomApprox.match(/data-date=/g) || []).length, 26 * 7, '26x7 heatmap cells');
assert.ok(roomApprox.includes(`${today.slice(0, 10)}: 3 contributions`), 'today cell count from push size');
assert.ok(roomApprox.includes('last 26 weeks'), 'heatmap range labelled');
// exact calendar via GraphQL when token set (fresh store)
const tokenStore = { get: async () => null, set: async () => {} };
const roomExact = await (await handle(new Request('http://x/api/room.svg'), { ...testEnv, GITHUB_TOKEN: 'test-token' }, tokenStore, mockFetch)).text();
assert.ok(roomExact.includes('9 total · 2d streak') && roomExact.includes('exact calendar'), 'exact total/streak labelled');
assert.ok(roomExact.includes(`${today.slice(0, 10)}: 7 contributions`), 'today cell count from calendar');
assert.ok((await (await get('/api/hero')).text()).includes('The Octocat'), 'hero name from GitHub API');
assert.ok((await (await get('/api/stats')).text()).includes('PUBLIC GISTS'), 'stats gists from API, no hardcoded status');
assert.ok(!(await (await get('/api/stats')).text()).includes('building'), 'no hardcoded building status');
// Regression: personal HERO/SITE/WEATHER env belongs to DEFAULT_USER only.
// ?username=octocat must not leak the default user's hero/site/city.
const personalEnv = { DEFAULT_USER: 'sourabhbeni', HERO_TITLE: "Saurabh",
  HERO_SUBTITLE: 'Cybersecurity student · Irvine, California', HERO_TAGLINE: 'Privacy is a myth.',
  HERO_SKILLS: 'Python · AWS · SQL · ethical hacking', SITE_LABEL: 'beniwal.me',
  WEATHER_CITY: 'Irvine, California', WEATHER_LAT: '33.6846', WEATHER_LON: '-117.8265', WEATHER_TZ: 'America/Los_Angeles' };
const freshStore = () => { const m = new Map(); return { get: async k => m.get(k) ?? null, set: async (k, v) => m.set(k, v) }; };
const heroOcto = await (await handle(new Request('http://x/api/hero.svg?username=octocat'), personalEnv, freshStore(), mockFetch)).text();
assert.ok(heroOcto.includes('The Octocat') && heroOcto.includes('San Francisco') && heroOcto.includes('github.blog'), 'octocat hero from GitHub profile');
for (const leak of ['Saurabh', 'beniwal.me', 'Irvine', 'Privacy is a myth', 'Cybersecurity student'])
  assert.ok(!heroOcto.includes(leak), `octocat hero must not leak ${leak}`);
const heroDefault = await (await handle(new Request('http://x/api/hero.svg'), personalEnv, freshStore(), mockFetch)).text();
assert.ok(heroDefault.includes("Saurabh") && heroDefault.includes('beniwal.me') && heroDefault.includes('Privacy is a myth'), 'default hero keeps personal env');
const heroExplicit = await (await handle(new Request('http://x/api/hero.svg?username=SourabhBeni'), personalEnv, freshStore(), mockFetch)).text();
assert.ok(heroExplicit.includes("Saurabh"), 'explicit default username (any case) keeps personal env');
const wxOcto = await handle(new Request('http://x/api/weather.svg?username=octocat'), personalEnv, freshStore(), mockFetch);
const wxOctoBody = await wxOcto.text();
assert.equal(wxOcto.headers.get('x-data-state'), 'placeholder', 'octocat weather placeholder, not default city');
assert.ok(!wxOctoBody.includes('Irvine') && !wxOctoBody.includes('61°F'), 'octocat weather must not leak Irvine');
const wxDefault = await (await handle(new Request('http://x/api/weather.svg'), personalEnv, freshStore(), mockFetch)).text();
assert.ok(wxDefault.includes('Irvine, California') && wxDefault.includes('61°F'), 'default weather keeps config city');
const roomOcto = await (await handle(new Request('http://x/api/room.svg?username=octocat'), personalEnv, freshStore(), mockFetch)).text();
assert.ok(!roomOcto.includes('Irvine'), 'octocat room must not leak Irvine');
assert.ok(roomOcto.includes('demo-repo'), 'octocat room still shows octocat activity');
console.log('ALL TESTS PASS');
