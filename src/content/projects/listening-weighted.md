---
title: Listening, weighted
summary: Ranks my music history by intent instead of stream count — replays, deliberate choice and recency over shuffle drift.
year: 2026
stack: ['Astro', 'SQLite', 'TypeScript']
status: wip
repo: https://github.com/ariez-md/portfolio
featured: true
order: 1
---

Every streaming service will tell you your top artist. None of them tell you which
artists you *chose*.

A track played forty times while I worked is not a favourite — it's a loop I forgot to
turn off. A track I restarted eleven times on purpose at 11pm is. Stream counts can't
tell those apart, so I built the ranking I wanted.

The live page is at [**/projects/listening**](/projects/listening) — it runs on my own
export. Architecture notes below.

## Choices worth defending

**No database at runtime.** SQL runs during the build; the deployed site is static and
ships one aggregate JSON file. My listening history never leaves my machine, and the
page can honestly claim it does nothing on load.

**Charts as static markup.** No chart library. A bar chart is rectangles and a line chart
is a polyline — hand-writing them removed a dependency and the JavaScript that came with
it.

**Nothing third-party on page load.** The play embeds render only after a click. A player
that loaded itself would set cookies and make the privacy claim false.

## What I'd redo

Scrobbles don't record duration, so listening hours are estimated. Real per-track duration
would let the intent inference use "did they skip it" instead of guessing from the clock —
that's the next version.
