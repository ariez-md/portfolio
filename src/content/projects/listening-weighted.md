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

## What the real data broke

The first version ran on a handful of test rows and looked fine. Then I imported
42,522 real scrobbles — 995 artists, 3,056 tracks, back to November 2024 — and it was
wrong in two ways that test data never shows.

**My top artist was split in half.** Last.fm stores whatever the scrobbler sent, so
`Travis Scott` and `Travi$ Scott` are different strings. To the ranking they were
different people: 11,482 plays and 2,342 plays, and he landed fourth behind Metro Boomin.
A name map folds the obvious ones together before ranking. He is at 13,824 now, and
the gap to second place is not close.

That's the whole argument of this project in one bug. The service shows a confident
number computed from dirty strings, and nobody sees the split because the number is
large enough to look right.

**A four-play artist sat in eighth place.** Weighted ranking compares heavy rotation
against heavy rotation; it doesn't know what to do with a soundtrack I played once.
Arcane with 4 plays outranked artists with hundreds, because the score rewards recency
and the sample was too small for that reward to mean anything. The list now requires 50
plays to appear at all.

Both fixes are about a dozen lines. Finding them took an hour of staring at numbers
that contradicted what I know about my own listening — which is the part I'd actually
defend.

## What I'd redo

Scrobbles don't record duration, so listening hours are estimated. Real per-track duration
would let the intent inference use "did they skip it" instead of guessing from the clock —
that's the next version.
