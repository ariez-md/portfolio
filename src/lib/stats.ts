import { DatabaseSync } from 'node:sqlite';

export type Intent = 'background' | 'focus' | 'active';

export interface Play {
  song: string;
  artist: string;
  album: string | null;
  playedAt: string;
  ident: string;
  intent: Intent;
}

export interface Ranked<T> {
  item: T;
  score: number;
  plays: number;
}

/* The weights that make "most listened" disagree with "played most often". */
const WEIGHTS = {
  replayBonus: 0.5,
  volumeExponent: 0.35,
  recencyPerYear: 0.035,
};

const SESSION_GAP_MINUTES = 45;

function inferIntent(playedAt: string, sameArtistRun: number): Intent {
  const hour = new Date(playedAt).getHours();
  if (hour >= 22 || hour < 7 || hour === 8) return 'background';
  if (hour >= 9 && hour < 18 && sameArtistRun < 3) return 'focus';
  return 'active';
}

export function loadPlays(dbPath: string): Play[] {
  const db = new DatabaseSync(dbPath, { readOnly: true });
  const rows = db
    .prepare('SELECT artist, song, album, played_at, intent FROM plays ORDER BY played_at')
    .all() as {
      artist: string;
      song: string;
      album: string | null;
      played_at: string;
      intent: Intent | null;
    }[];
  db.close();

  const seen = new Set<string>();
  const unique: typeof rows = [];
  for (const row of rows) {
    const key = `${row.artist}\u0000${row.song}\u0000${row.played_at.slice(0, 19)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(row);
  }

  let lastArtist: string | null = null;
  let lastAt = 0;
  let run = 0;

  return unique.map((row) => {
    const at = Date.parse(row.played_at);
    run = lastArtist === row.artist && (at - lastAt) / 60_000 <= SESSION_GAP_MINUTES ? run + 1 : 1;
    lastArtist = row.artist;
    lastAt = at;

    return {
      song: row.song,
      artist: row.artist,
      album: row.album,
      playedAt: row.played_at.slice(0, 19),
      ident: `${row.artist}\u0000${row.song}`,
      intent: row.intent ?? inferIntent(row.played_at, run),
    };
  });
}

function groupBy<T>(plays: T[], keyOf: (play: T) => string): T[][] {
  const groups = new Map<string, T[]>();
  for (const play of plays) {
    const bucket = groups.get(keyOf(play));
    if (bucket) bucket.push(play);
    else groups.set(keyOf(play), [play]);
  }
  return [...groups.values()];
}

export function rank<T extends { playedAt: string }>(
  plays: T[],
  keyOf: (play: T) => string,
  latestYear: number,
): Ranked<T>[] {
  const total = plays.length || 1;
  const out: Ranked<T>[] = [];

  for (const bucket of groupBy(plays, keyOf)) {
    const perDay = new Map<string, number>();
    for (const play of bucket) {
      const day = play.playedAt.slice(0, 10);
      perDay.set(day, (perDay.get(day) ?? 0) + 1);
    }
    let replays = 0;
    for (const count of perDay.values()) replays += Math.min(count - 1, 3);

    const volume = Math.pow(bucket.length / total, WEIGHTS.volumeExponent);
    const recency =
      bucket.reduce((sum, play) => {
        const age = Math.max(0, latestYear - Number(play.playedAt.slice(0, 4)));
        return sum + Math.exp(-WEIGHTS.recencyPerYear * age);
      }, 0) / bucket.length;

    out.push({
      item: bucket[0],
      plays: bucket.length,
      score: volume * recency + WEIGHTS.replayBonus * (replays / bucket.length),
    });
  }

  return out.sort((a, b) => b.score - a.score);
}

export function habitBreakdown(plays: Play[]) {
  const byIntent = new Map<Intent, number>();
  const byHour = Array.from({ length: 24 }, () => 0);
  const byWeekday = Array.from({ length: 7 }, () => 0);
  const byYear = new Map<string, number>();
  let previous: number | null = null;
  const gaps: number[] = [];

  for (const play of plays) {
    byIntent.set(play.intent, (byIntent.get(play.intent) ?? 0) + 1);
    const at = new Date(play.playedAt);
    byHour[at.getHours()] += 1;
    byWeekday[(at.getDay() + 6) % 7] += 1;
    const year = play.playedAt.slice(0, 4);
    byYear.set(year, (byYear.get(year) ?? 0) + 1);

    const ms = at.getTime();
    if (previous !== null) {
      const gap = (ms - previous) / 1000;
      if (gap > 30 && gap < 4 * 3600) gaps.push(gap);
    }
    previous = ms;
  }

  gaps.sort((a, b) => a - b);

  return {
    byIntent: [...byIntent.entries()].sort((a, b) => b[1] - a[1]),
    byHour,
    byWeekday,
    byYear: [...byYear.entries()].sort(([a], [b]) => a.localeCompare(b)),
    medianGapSeconds: gaps.length ? gaps[Math.floor(gaps.length / 2)] : 0,
  };
}
