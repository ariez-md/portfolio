# portfolio

Personal portfolio built with Astro 7 + Tailwind CSS 4. Fully static, ~0 JS.

## Run it

```sh
npm install
npm run dev      # http://localhost:4321
npm run build    # static output in dist/
```

Dev server in the background: `npx astro dev --background`, then `npx astro dev status` /
`npx astro dev logs` / `npx astro dev stop`.

## Add a project

Create `src/content/projects/<slug>.md` — it becomes a card on the home page
(if `featured: true`), an entry on `/projects`, and a page at `/projects/<slug>`.

```yaml
---
title: Night log
summary: Track climbing sessions without a spreadsheet.   # keep under ~140 chars
year: 2026
stack: ['Next.js', 'Postgres']
status: wip        # live | wip | archived
repo: https://github.com/you/night-log   # optional
demo: https://night-log.vercel.app       # optional
featured: true
order: 1
---
```

Frontmatter is validated in `src/content.config.ts`; a typo fails the build.

## The listening feature (`/projects/listening`)

A data project on top of the same site. It answers questions about my own listening
history that the services cannot: **which artists I actually chose**, rather than which
ones the algorithm queued.

How it works — everything is local, and the deployed site is static:

```sh
npm run import:lastfm -- <lastfm-username>                # scrobbles via API (LASTFM_API_KEY in .env)
npm run import:listening -- path/to/export.csv [source]   # or a CSV/JSON export; both de-duplicate
npm run data                                              # db -> src/content/listening/stats.json
```

**Last.fm calls are resumable and idempotent.** Scrobbles carry no duration, so track
length is looked up per album (cached, ~2 API calls per album) and falls back to a 3:30
estimate when unknown. Hours on the page are therefore approximate — the credits say so.
Running `npm run import:lastfm` again tomorrow only fetches and inserts what is missing.

`npm run dev` and `npm run build` run `npm run data` first, so a fresh export is always
reflected. Nothing is fetched at runtime — first-party analytics in spirit.

### The idea worth defending

Most-streamed is wrong. It mixes background playlists, shuffle drift and whatever
autoplayed. A track you deliberately restarted eleven times matters more than one that
played forty times in a row while you worked. So ranking is:

- **replays per listen** — same track again on the same day, capped so a single loop
  does not dominate;
- **volume, sub-linearly** — obsessive weeks should not bury taste;
- **recency** — recent years weigh more, old favourites never hit zero;
- **intent** — inferred from the hour of day and whether the same artist kept playing
  (nobody chooses a 3am shuffle run).

Weights live in one object at the top of `src/lib/stats.ts`. Changing them is the point;
the page says so.

### Files

| Path | Purpose |
| --- | --- |
| `data/listening.db` | SQLite store (git-ignored). `plays` table + `completed_plays` view |
| `scripts/import-listening.ts` | CSV/JSON importer, de-duplicates across exports |
| `scripts/compute-stats.ts` | Aggregates into the published JSON (capped output, no PII) |
| `src/lib/stats.ts` | Scoring, ranking, habit breakdown |
| `src/content/listening/stats.json` | The only listening data that ships |
| `src/pages/projects/[...slug].astro` | One route, two shapes: Markdown projects + data features |

## Where things live

| Path | Purpose |
| --- | --- |
| `src/content/projects/` | Project write-ups (Markdown + typed frontmatter) |
| `src/layouts/Base.astro` | `<head>`, header, footer |
| `src/styles/global.css` | Design tokens, base styles, prose |
| `src/styles/utilities.css` | Classes the JSX islands rely on |
| `src/components/ChartMarkup.astro` | Dependency-free SVG bar/line charts (static markup) |
| `src/components/PlayableEmbed.tsx` | The single island: click-to-load a player |

## Theming

Colours are one set of Tailwind `@theme` tokens using CSS `light-dark()`, with
`color-scheme: light dark` on `:root`. Dark mode follows the OS with no duplicated
media queries and no state to desync.

## Before you publish

- Replace `arz.`, the headline, and `your-handle` / `you@example.com` placeholders
- Delete or rewrite `src/content/projects/example-project.md`
- `git check-ignore data/listening.db` should print the path (the DB stays local)
- `npx vercel` to deploy — the framework preset is auto-detected
