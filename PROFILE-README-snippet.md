<!-- Generated for CARD_MODE=local (the default). Regenerate any time with
     `npm run snippet` after setting CARD_MODE / CARD_BASE_URL in .env.
     room = weather window + activity monitor in one card (old /api/activity.svg and /api/weather.svg endpoints still work).
     local = SVGs committed in your profile repo under cards/; GitHub serves
     them directly (fastest, no camo proxy). Fetch each card once from your
     deployment and add a daily GitHub Action curling your /api/*.svg
     endpoints to refresh them. -->

![Hero](./cards/hero.svg)

![Profile views](./cards/views.svg)
![Trophies](./cards/trophy.svg)

![GitHub stats](./cards/stats.svg)
![Top languages](./cards/langs.svg)

![Streak](./cards/streak.svg)

![The room — weather window, activity monitor](./cards/room.svg)

![Pixel cat](./cards/cat.svg)

<!-- CARD_MODE=camo alternative: reference the live deployment directly.
     GitHub proxies external images via camo.githubusercontent.com, which
     can fail for some hosts ("Cannot proxy the given URL") — if images
     break, stay on local. Set in .env:
       CARD_MODE=camo
       CARD_BASE_URL=https://cards.beniwal.me   (your Worker/Docker domain)
     then run `npm run snippet`. It outputs:

![Hero](https://cards.beniwal.me/api/hero.svg)
![Profile views](https://cards.beniwal.me/api/views.svg)
![Trophies](https://cards.beniwal.me/api/trophy.svg)
![GitHub stats](https://cards.beniwal.me/api/stats.svg)
![Top languages](https://cards.beniwal.me/api/langs.svg)
![Streak](https://cards.beniwal.me/api/streak.svg)
![The room — weather window, activity monitor](https://cards.beniwal.me/api/room.svg)
![Pixel cat](https://cards.beniwal.me/api/cat.svg)
-->

<!-- Clean profile layout (recommended): hero + room + stats + langs only.
     Drop views/trophy/streak/cat from the README to avoid clutter (cat is
     already in the room card; endpoints/files still exist). Add local SVG
     link buttons above the hero, e.g.:
<p align="center">
  <a href="https://linkedin.com/in/YOUR-HANDLE"><img src="./cards/button-linkedin.svg" alt="LinkedIn" width="220" /></a>
  <a href="https://YOUR-SITE"><img src="./cards/button-website.svg" alt="Website" width="220" /></a>
</p>
-->
