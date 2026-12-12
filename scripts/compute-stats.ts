/* Recomputes src/content/listening/stats.json from data/listening.db.
   Runs automatically before dev and build. */

import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadPlays, rank, habitBreakdown } from '../src/lib/stats.ts';

const dbPath = resolve('data/listening.db');
const outPath = resolve('src/content/listening/stats.json');
mkdirSync(resolve('src/content/listening'), { recursive: true });

/* Last.fm keeps whatever the scrobbler sent. Same artist, two spellings, and the
   weighted rank punishes it: Travi$ Scott and Travis Scott each look half as
   loyal as they are. Fold the obvious ones before ranking. */
const ARTIST_ALIASES: Record<string, string> = {
  'Travi$ Scott': 'Travis Scott',
  'A$AP Rocky': 'A$AP Rocky',
  'ASAP Rocky': 'A$AP Rocky',
};
const canonicalArtist = (artist: string) => ARTIST_ALIASES[artist] ?? artist;

const round = (value: number, places = 1) => Math.round(value * 10 ** places) / 10 ** places;

if (!existsSync(dbPath)) {
  console.error(`Missing ${dbPath}. Run \`npm run import:listening -- <export>\` first.`);
  process.exit(1);
}

const BUILD_DATE = new Date().toISOString().slice(0, 10);
const MIN_ARTIST_PLAYS = 50;

const plays = loadPlays(dbPath).map((play) => ({ ...play, artist: canonicalArtist(play.artist) }));
if (!plays.length) {
  console.warn('data/listening.db has no plays yet - writing an empty stats file.');
  writeFileSync(
    outPath,
    JSON.stringify([{ id: 'listening', generatedAt: BUILD_DATE, empty: true }], null, 2) + '\n',
  );
  process.exit(0);
}

const latestYear = Math.max(...plays.map((play) => Number(play.playedAt.slice(0, 4))));
const habits = habitBreakdown(plays);

const db = new DatabaseSync(dbPath, { readOnly: true });
const played = db.prepare(
  'SELECT artist, COALESCE(SUM(ms_played), 0) AS ms FROM plays GROUP BY artist',
).all() as { artist: string; ms: number }[];
db.close();
const artistMs = new Map(played.map((row) => [row.artist, row.ms]));
const totalMs = played.reduce((sum, row) => sum + row.ms, 0);

const songRanks = rank(plays, (play) => play.ident, latestYear);
const artistRanks = rank(plays, (play) => play.artist, latestYear);

const byYear = habits.byYear.map(([year, count]) => ({
  year,
  plays: count,
  songs: new Set(plays.filter((play) => play.playedAt.startsWith(year)).map((play) => play.ident)).size,
  artists: new Set(plays.filter((play) => play.playedAt.startsWith(year)).map((play) => play.artist)).size,
}));

const stats = {
  id: 'listening',
  /* Date only. A full timestamp made the file change on every build, so the
     committed stats churned in git for no reason. */
  generatedAt: BUILD_DATE,
  totals: {
    plays: plays.length,
    hours: round(totalMs / 3_600_000, 1),
    songs: new Set(plays.map((play) => play.ident)).size,
    artists: new Set(plays.map((play) => play.artist)).size,
    firstPlay: plays[0].playedAt,
    lastPlay: plays[plays.length - 1].playedAt,
  },
  /* `plays` is the raw count people expect. Ordering uses the weighted score,
     which is why this list disagrees with "most streamed" lists. */
  /* Weighting is for comparing heavy hitters. Four plays against twelve
     thousand is not an interesting comparison, so the list needs a floor. */
  topArtists: artistRanks
    .filter((entry) => entry.plays >= MIN_ARTIST_PLAYS)
    .slice(0, 12)
    .map((entry) => ({
    name: entry.item.artist,
    plays: entry.plays,
    hours: round((artistMs.get(entry.item.artist) ?? 0) / 3_600_000, 1),
  })),
  topSongs: songRanks.slice(0, 15).map((entry) => ({
    name: entry.item.song.split(' — ').pop() ?? entry.item.song,
    artist: entry.item.artist,
    plays: entry.plays,
  })),
  byYear,
  byHour: habits.byHour,
  byWeekday: habits.byWeekday,
  byIntent: habits.byIntent.map(([intent, count]) => ({
    intent,
    plays: count,
    share: round((count / plays.length) * 100, 1),
  })),
  medianGapSeconds: Math.round(habits.medianGapSeconds),
};

writeFileSync(outPath, JSON.stringify([stats], null, 2) + '\n');
console.log(`Wrote stats.json - ${plays.length} plays, ${stats.totals.hours}h, ${totalMs ? 'weights applied' : 'no duration data'}.`);
