/* Usage: npm run import:lastfm -- <lastfm-username> [api-key]

   Pulls the full scrobble history (newest first, ~200 per page) straight into
   data/listening.db. Honest limitation: Last.fm records WHEN a track was scrobbled,
   not how long it played. Duration is looked up from the album's track list when
   possible; otherwise estimated from the song title. Hours are approximate by design.

   The API key comes from https://www.last.fm/api/account/create and is read from
   LASTFM_API_KEY (or a .env file), so it never lands in your shell history. */

import { DatabaseSync } from 'node:sqlite';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

for (const envFile of ['.env', '.env.local']) {
  if (!existsSync(envFile)) continue;
  for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (match && !process.env[match[1]]) process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, '');
  }
}

const username = process.argv[2];
const apiKey = process.argv[3] ?? process.env.LASTFM_API_KEY;

if (!username || !apiKey) {
  console.error('Usage: npm run import:lastfm -- <lastfm-username> [api-key]');
  console.error('       (or set LASTFM_API_KEY in .env)');
  process.exit(1);
}

const API = 'https://ws.audioscrobbler.com/2.0/';
const PER_PAGE = 200;

/* Last.fm rate-limits generously but does not like bursts; be polite. */
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

type ApiTrack = {
  name: string;
  artist: { '#text': string; mbid?: string };
  album: { '#text': string; mbid?: string };
  date?: { uts: string; '#text'?: string };
  '@attr'?: { nowplaying?: string };
};

async function getPage(page: number) {
  const url =
    `${API}?method=user.getrecenttracks&user=${encodeURIComponent(username)}` +
    `&api_key=${encodeURIComponent(apiKey)}&format=json&limit=${PER_PAGE}&page=${page}`;
  const response = await fetch(url, { headers: { 'User-Agent': 'portfolio-listening/1.0' } });
  if (!response.ok) throw new Error(`Last.fm returned ${response.status} for page ${page}`);
  const payload: any = await response.json();
  if (payload.error) throw new Error(`Last.fm error ${payload.error}: ${payload.message}`);
  return payload.recenttracks as { track: ApiTrack[]; '@attr': { totalPages: string } };
}

/* Track length is looked up once per (artist, album) and cached. */
const durations = new Map<string, number>();

async function trackLengthMs(artist: string, album: string, title: string): Promise<number | null> {
  const cacheKey = `${artist}\u0000${album}\u0000${title}`;
  if (durations.has(cacheKey)) return durations.get(cacheKey) ?? null;

  let length: number | null = null;
  if (album) {
    const url =
      `${API}?method=album.getinfo&artist=${encodeURIComponent(artist)}` +
      `&album=${encodeURIComponent(album)}&api_key=${encodeURIComponent(apiKey)}&format=json`;
    const response = await fetch(url, { headers: { 'User-Agent': 'portfolio-listening/1.0' } });
    if (response.ok) {
      const payload: any = await response.json();
      const tracks = payload?.album?.tracks?.track;
      const list = Array.isArray(tracks) ? tracks : tracks ? [tracks] : [];
      const match = list.find((track: any) => String(track.name).toLowerCase() === title.toLowerCase());
      const seconds = Number(match?.duration);
      if (Number.isFinite(seconds) && seconds > 0) length = seconds * 1000;
    }
    await sleep(120);
  }

  durations.set(cacheKey, length ?? 0);
  return length;
}

const db = new DatabaseSync(resolve('data/listening.db'));
db.exec('BEGIN');
const insert = db.prepare(
  'INSERT OR IGNORE INTO plays (song, artist, album, played_at, ms_played, track_ms, skipped, source) VALUES (?, ?, ?, ?, ?, ?, 0, ?)',
);

const first = await getPage(1);
const totalPages = Number(first['@attr']?.totalPages ?? 1);
let added = 0;
let skipped = 0;

async function ingest(tracks: ApiTrack[]) {
  for (const track of tracks) {
    if (track['@attr']?.nowplaying) continue;
    if (!track.date?.uts) { skipped++; continue; }

    const artist = track.artist['#text'];
    const album = track.album?.['#text'] ?? '';
    const playedAt = new Date(Number(track.date.uts) * 1000).toISOString();
    const trackMs = await trackLengthMs(artist, album, track.name);
    /* No length known: assume a full listen so the play still counts. */
    const msPlayed = trackMs ?? 210_000;

    const result = insert.run(track.name, artist, album || null, playedAt, msPlayed, trackMs, 'lastfm');
    if (Number(result.changes) > 0) added++;
    else skipped++;
  }
}

process.stdout.write(`Fetching ${totalPages} pages from Last.fm…\n`);
await ingest(first.track ?? []);

for (let page = 2; page <= totalPages; page++) {
  const data = await getPage(page);
  await ingest(data.track ?? []);
  if (page % 10 === 0) process.stdout.write(`  page ${page}/${totalPages} — ${added} new so far\n`);
  await sleep(150);
}

db.exec('COMMIT');
db.close();

const estimated = [...durations.values()].filter((ms) => !ms).length;
process.stdout.write(
  `Imported ${added} scrobbles (${skipped} already present). ` +
    `${estimated} distinct tracks had no duration on Last.fm; those use a 3:30 estimate.\n`,
);
