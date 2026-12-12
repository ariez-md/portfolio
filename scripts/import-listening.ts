/* Usage: npm run import:listening -- <file> [source]

   Reads a CSV or JSON file with one listening event per row. Accepts both the
   site's own column names and the common export ones:

     song   : song | track_name | track | title
     artist : artist | artist_name | artists | artistNames
     album  : album | album_name
     when   : played_at | end_time_utc | end_time | timestamp | uts
     length : ms_played | played_ms            (optional; actual listening time)
     track  : track_ms | track_duration_ms     (optional; full track length)

   Rows are de-duplicated, so re-importing the same file is safe. */

import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

type Row = Record<string, string | number | null>;

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (quoted && line[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = !quoted;
    } else if (char === ',' && !quoted) {
      cells.push(cell);
      cell = '';
    } else cell += char;
  }
  cells.push(cell);
  return cells;
}

function parseCsv(text: string): Row[] {
  const lines = text.split(/\r?\n/).filter((line) => line.trim());
  const header = splitCsvLine(lines[0]).map((name) => name.trim());
  return lines.slice(1).map((line) => {
    const cells = splitCsvLine(line);
    const row: Row = {};
    header.forEach((name, index) => (row[name] = cells[index]?.trim() ?? null));
    return row;
  });
}

function pick(row: Row, ...names: string[]): string | null {
  for (const name of names) {
    const value = row[name];
    if (value !== undefined && value !== null && String(value).trim() !== '') return String(value).trim();
  }
  return null;
}

/* uts values are unix seconds; everything else is parsed as a date string. */
function toIso(value: string): string | null {
  const asNumber = Number(value);
  const ms = Number.isFinite(asNumber) && value.length >= 9 ? asNumber * 1000 : Date.parse(value);
  if (!Number.isFinite(ms)) return null;
  const date = new Date(ms);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

const file = process.argv[2];
const source = process.argv[3] ?? 'export';
if (!file) {
  process.stderr.write('Usage: npm run import:listening -- <path-to-export.csv|json> [source]\n');
  process.exit(1);
}

const text = readFileSync(resolve(file), 'utf8').trim();
let rows: Row[];
if (text.startsWith('[') || text.startsWith('{')) {
  const parsed = JSON.parse(text);
  rows = Array.isArray(parsed) ? parsed : (parsed.items ?? parsed.data ?? []);
} else {
  rows = parseCsv(text);
}
if (!rows.length) {
  process.stderr.write(`No rows found in ${file}\n`);
  process.exit(1);
}

const db = new DatabaseSync(resolve('data/listening.db'));
const insert = db.prepare(
  'INSERT OR IGNORE INTO plays (song, artist, album, played_at, ms_played, track_ms, skipped, source) VALUES (?, ?, ?, ?, ?, ?, 0, ?)',
);

let added = 0;
let incomplete = 0;
let undated = 0;

db.exec('BEGIN');
for (const row of rows) {
  const song = pick(row, 'song', 'track_name', 'track', 'title');
  const artist = pick(row, 'artist', 'artist_name', 'artists', 'artistNames');
  const when = pick(row, 'played_at', 'end_time_utc', 'end_time', 'timestamp', 'uts');
  if (!song || !artist) {
    incomplete++;
    continue;
  }

  const playedAt = when ? toIso(when) : null;
  if (!playedAt) {
    undated++;
    continue;
  }

  const trackMs = Number(pick(row, 'track_ms', 'track_duration_ms') ?? 0) || null;
  const explicitPlayed = Number(pick(row, 'ms_played', 'played_ms') ?? 0);
  /* Last.fm exports carry no duration; assume a full listen so the play counts. */
  const msPlayed = explicitPlayed > 0 ? explicitPlayed : (trackMs ?? 210_000);

  const result = insert.run(
    song,
    artist,
    pick(row, 'album', 'album_name'),
    playedAt,
    msPlayed,
    trackMs,
    source,
  );
  if (Number(result.changes) > 0) added++;
}
db.exec('COMMIT');
db.close();

const notes = [
  incomplete ? `${incomplete} rows missing song/artist` : '',
  undated ? `${undated} rows with an unreadable date` : '',
].filter(Boolean);
process.stdout.write(
  `Imported ${added} new plays from ${file}` +
    (notes.length ? ` (skipped: ${notes.join(', ')})` : '') +
    `.\n`,
);
