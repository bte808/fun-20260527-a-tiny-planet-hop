# Tiny Planet Hop

Tiny Planet Hop is a tiny browser runner where you orbit a toy planet, hop over red craters, grab yellow starbits, and try to reach the sunrise gate before the timer runs out.

It is a static HTML/CSS/JavaScript game: no login, no server, no build step, no private data, and no external assets.

## Why it exists

This was built for the 2026-05-27 daily fun-project incubation run, worker A, with the fixed direction "fun".

The public-web scan focused on recent Show HN posts from 2026-05-27. The inspiration was the quick "open it and play with it" quality of small interactive pages and the novelty loop of random discovery, especially:

- Recent Show HN listings via Hacker News Algolia: <https://hn.algolia.com/api/v1/search_by_date?tags=show_hn&hitsPerPage=12&numericFilters=created_at_i%3E1779206400>
- "Show HN: Stumbleback" as a reminder that random novelty can be fun: <https://news.ycombinator.com/item?id=48289683>
- "Show HN: I turned my personal website into a bash shell (with Vim)" as a reminder to include a playful surface with a little discovery: <https://news.ycombinator.com/item?id=48286307>

No code, copy, design, or assets were copied from those projects.

## What you can do

- Start a one-minute circular runner immediately.
- Restart a run from the main button without waiting for a crash or timeout.
- Jump with Space, Arrow Up, tap/click, or the Jump button.
- Clear red craters and sparks.
- Collect low and high starbits.
- Aim for sky rings to build combo.
- Reach the sunrise gate for a time and lives bonus.
- Pick Breezy, Comet, or Meteor difficulty.
- Preview the daily route count for hazards, pickups, and sky rings before you start.
- Open a specific route with `?date=YYYY-MM-DD&difficulty=breezy`.
- Copy the current route link as a replayable challenge.
- Copy a short share result after the run.
- Keep a local best score per date and difficulty.

## Why it is fun

The player is always moving, so each choice is tiny and urgent: jump now, wait half a beat, or risk clipping a crater to keep a combo alive. The whole run fits in under a minute, but the daily seed, route preview, shareable challenge link, three speeds, starbits, rings, and local best score make it easy to retry.

## How to run

Public demo: <https://bte808.github.io/fun-20260527-a-tiny-planet-hop/>

Open `index.html` directly, or run a local static server:

```bash
npm start
```

Then open <http://localhost:5197>.

## Checks

```bash
npm run check
npm test
```

The smoke test verifies deterministic daily stage generation, route summary text, the Asia/Shanghai date helper, jump controls, hazard resolution, a finishable skilled Breezy run, and challenge share text.

## Project shape

- `index.html` is the game shell.
- `styles.css` is the responsive layout.
- `src/game.js` holds the deterministic game rules.
- `src/app.js` handles input, canvas rendering, HUD, local best score, and share copy.
- `scripts/smoke-test.mjs` is the Node smoke test.

## Possible next steps

- Add audio beeps using the Web Audio API.
- Add optional ghost replay for the previous best run.
