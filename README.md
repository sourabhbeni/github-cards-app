# github-cards-app

One self-hosted app for **all** your GitHub profile README cards — profile
views, trophies, stats, top languages, contribution streak, a hero card,
local weather, and recent activity. It replaces the usual pile of third-party
card services (komarev views, Vercel trophy/stats/top-langs, Heroku streak),
so your profile never breaks because someone else's free tier died.

Animated liquid-glass SVG (SMIL/CSS inside the SVG — GitHub-safe, no JS, no
external images/fonts). Zero dependencies, one shared core (`src/core.js`),
**two deploy options — pick either:**

| Option | Entry | Persistence | Cost |
|---|---|---|---|
| **A. Cloudflare Worker** | `src/worker.js` | KV binding `CARDS_KV` (views + cache) | Free tier |
| **B. Docker** (any VPS / Oracle / homelab) | `src/server.js` (Node 22) | JSON file on `/data` volume | Your server |

## Endpoints (all `image/svg+xml`)

| Endpoint | Replaces | Notes |
|---|---|---|
| `/api/views` | komarev ghpvc | Persistent counter. `?count=false` = read-only |
| `/api/trophy` | github-profile-trophy | Tiers from stars/followers/repos/forks/years/contributions |
| `/api/stats` | github-readme-stats | Repos, stars, followers, following, forks, since, location |
| `/api/langs` | github-readme-stats top-langs | Weighted by repo size, animated bars |
| `/api/streak` | github-readme-streak-stats | Exact with `GITHUB_TOKEN` (GraphQL calendar); without, approximate from recent public push events and labelled as such |
| `/api/hero` | — | Tiny room, typing monitor, pixel cat, your tagline |
| `/api/weather` | — | Open-Meteo, no API key, configurable city/coords |
| `/api/activity` | — | Recently pushed public repos |
| `/health` | — | JSON status + endpoint list |

Every endpoint accepts `?username=<any-github-user>`, so one deployment can
serve many profiles:

```markdown
![Stats](https://cards.example.com/api/stats?username=octocat)
![Views](https://cards.example.com/api/views?username=octocat)
```

Without `?username=`, it uses your configured `DEFAULT_USER`.

## Configuration

Set via Worker `[vars]`/secrets, Docker `.env`, or plain environment
variables. See [`.env.example`](.env.example).

| Variable | Required | Purpose |
|---|---|---|
| `DEFAULT_USER` | yes | GitHub username used when `?username=` is absent |
| `GITHUB_TOKEN` | no | Fine-grained, public read-only token. Raises GitHub API rate limit + exact streak calendar. **Secret — never commit it** |
| `CACHE_TTL_SEC` | no | Cache lifetime, default `1800` |
| `HERO_TITLE`, `HERO_SUBTITLE`, `HERO_TAGLINE`, `HERO_SKILLS`, `SITE_LABEL` | no | Hero card text |
| `WEATHER_CITY`, `WEATHER_LAT`, `WEATHER_LON`, `WEATHER_TZ` | no | Weather card location (defaults Irvine, CA) |

## Option A — Cloudflare Worker (recommended)

Free, nothing to babysit, KV persists the view counter and cache.

```bash
git clone https://github.com/sourabhbeni/github-cards-app.git
cd github-cards-app
# edit wrangler.toml: set DEFAULT_USER (and hero/weather vars) to yours
npx wrangler login
npx wrangler kv namespace create CARDS_KV
# paste the returned id into wrangler.toml and uncomment the [[kv_namespaces]] block
npx wrangler secret put GITHUB_TOKEN   # optional
npx wrangler deploy
```

You get `https://github-cards-app.<your-subdomain>.workers.dev`. Optional:
attach a custom domain (e.g. `cards.example.com`) under
Workers → github-cards-app → Settings → Domains & Routes.

## Option B — Docker

Runs anywhere Docker does: Oracle Cloud, a VPS, a homelab box.

```bash
git clone https://github.com/sourabhbeni/github-cards-app.git
cd github-cards-app
cp .env.example .env     # set DEFAULT_USER; add GITHUB_TOKEN if you want exact streak
docker compose up -d --build
curl http://127.0.0.1:8080/health
```

Compose binds `127.0.0.1:8080` only — put Caddy, Nginx, or a Cloudflare
Tunnel in front for HTTPS, e.g. `cards.example.com → localhost:8080`.
Views/cache persist in the `cards-data` volume across restarts and rebuilds.
No Docker? `npm start` runs the same server directly (Node ≥ 20).

## Use in your profile README

Copy [`PROFILE-README-snippet.md`](PROFILE-README-snippet.md), replace
`cards.example.com` with your Worker/Docker domain, paste it into your
`username/username` profile repo README, and delete any old
komarev/Vercel/Heroku card lines.

## Caching / rate limits

- GitHub + weather responses are cached 30 min (`CACHE_TTL_SEC`) in KV or `/data`.
- On GitHub 403/429 or network failure, **stale cache is served**
  (`X-Data-State: stale`) instead of a broken image; with no cache yet, a
  placeholder card renders (`placeholder`).
- SVG responses: `public, max-age=1800, s-maxage=1800,
  stale-while-revalidate=86400` (views: `no-store`). GitHub's camo image
  proxy also caches, so view counts are approximate — same limitation as
  every profile-view counter.

## Test

```bash
npm test   # mocked GitHub/weather: all endpoints, views increment,
           # stale-on-rate-limit, placeholder fallback
```

## License

[MIT](LICENSE)
