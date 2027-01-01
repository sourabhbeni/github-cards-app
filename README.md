# github-cards-app

One self-hosted app for **all** your GitHub profile README cards — profile
views, trophies, stats, top languages, contribution streak, a hero card,
local weather, recent activity, and a combined room card (weather window + activity monitor). It replaces the usual pile of third-party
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
| `/api/views.svg` | komarev ghpvc | Persistent counter. `?count=false` = read-only |
| `/api/trophy.svg` | github-profile-trophy | Tiers from stars/followers/repos/forks/years/contributions |
| `/api/stats.svg` | github-readme-stats | Repos, stars, followers, following, forks, since, location |
| `/api/langs.svg` | github-readme-stats top-langs | Weighted by repo size, animated bars |
| `/api/streak.svg` | github-readme-streak-stats | Exact with `GITHUB_TOKEN` (GraphQL calendar); without, approximate from recent public push events and labelled as such |
| `/api/hero.svg` | — | Tiny room, typing monitor, pixel cat, your tagline |
| `/api/weather.svg` | — | Open-Meteo, no API key, configurable city/coords |
| `/api/activity.svg` | — | Recently pushed public repos |
| `/api/room.svg` | — | Combined room: weather as the window, recent activity on the desk monitor, pixel cat |
| `/api/cat.svg` | — | Pixel cat card |
| `/health` | — | JSON status + endpoint list |

Every endpoint accepts `?username=<any-github-user>`, so one deployment can
serve many profiles:

```markdown
![Stats](https://cards.example.com/api/stats.svg?username=octocat)
![Views](https://cards.example.com/api/views.svg?username=octocat)
```

Without `?username=`, it uses your configured `DEFAULT_USER`.

## Configuration

Set via Worker `[vars]`/secrets, Docker `.env`, or plain environment
variables. See [`.env.example`](.env.example).

| Variable | Required | Purpose |
|---|---|---|
| `CARD_MODE` | no | How your profile README references cards: `local` (default, committed `./cards/*.svg`, fastest, no camo proxy) or `camo` (live `${CARD_BASE_URL}/api/*.svg`, proxied by GitHub camo). Used by `npm run snippet` |
| `CARD_BASE_URL` | camo only | Live deployment base URL, e.g. `https://cards.beniwal.me` |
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

Pick a mode in `.env` (see [`.env.example`](.env.example)), generate the
snippet, paste it into your `username/username` profile repo README, and
delete any old komarev/Vercel/Heroku card lines:

```bash
npm run snippet            # reads CARD_MODE / CARD_BASE_URL from .env
```

- **`CARD_MODE=local` (default, recommended)** — commit the SVGs into your
  profile repo under `cards/` and reference `./cards/hero.svg` etc. GitHub
  serves them directly: fastest, no camo proxy, never breaks. The files are
  static snapshots, so refresh them periodically — e.g. a daily GitHub
  Action that curls your deployment's `/api/*.svg` endpoints into `cards/`.
- **`CARD_MODE=camo`** — reference the live deployment, e.g.
  `![Hero](https://cards.beniwal.me/api/hero.svg)` with
  `CARD_BASE_URL=https://cards.beniwal.me` (your Worker/Docker domain).
  Data is always live, but GitHub proxies external images through
  camo.githubusercontent.com, which can fail for some hosts
  ("Cannot proxy the given URL"). The app is camo-friendly (exact
  `image/svg+xml`, explicit `Content-Length`, `.svg` URLs, HEAD support,
  public cache headers); if camo still breaks your images, switch back to
  `local`.

[`PROFILE-README-snippet.md`](PROFILE-README-snippet.md) shows both outputs.

## Caching / rate limits

- GitHub + weather responses are cached 30 min (`CACHE_TTL_SEC`) in KV or `/data`.
- On GitHub 403/429 or network failure, **stale cache is served**
  (`X-Data-State: stale`) instead of a broken image; with no cache yet, a
  placeholder card renders (`placeholder`).
- SVG responses: `public, max-age=1800, s-maxage=1800,
  stale-while-revalidate=86400` (views: `max-age=0, must-revalidate`). GitHub's camo image
  proxy also caches, so view counts are approximate — same limitation as
  every profile-view counter.

## Test

```bash
npm test   # mocked GitHub/weather: all endpoints, views increment,
           # stale-on-rate-limit, placeholder fallback
```

## License

[MIT](LICENSE)

## Data sources (nothing hardcoded)

All numbers/text come from live APIs; placeholder `—` only if an API fails
with no cache (stale cache is served first, labelled via `X-Data-State`):

- Stats/trophy/langs/streak/activity/room monitor: GitHub REST API
  (`/users/<user>`, `/repos`, `/events/public`; exact contributions/streak via GraphQL
  contribution calendar when `GITHUB_TOKEN` is set, otherwise labelled
  approximate from public push-event commit counts). Stars/forks summed from owned non-fork
  repos; languages weighted by repo size.
- Hero: GitHub profile `name`/`bio`/`company`/`location`/`blog` + top
  languages, unless `HERO_*`/`SITE_LABEL` env overrides are set. Those
  overrides (and the weather location below) belong to `DEFAULT_USER`
  only: for any other `?username=` they are ignored, the hero uses that
  user's GitHub profile, and weather/room show a placeholder instead of
  the default user's city.
- Weather/room window: Open-Meteo live conditions for the
  `WEATHER_LAT`/`WEATHER_LON`/`WEATHER_CITY` env config (no coords in code).
- Views: own counter in KV (Cloudflare) or `/data` file (Docker).
- Personal values (username, hero text, weather location) live only in
  env/`wrangler.toml` config, never in source code.
