/* Usage: npm run import:listening -- <path-to-export> [source]

   Accepts CSV or JSON. Required per row: song/artist/played_at/ms_played (or
   track_name/artist_name/end_time_utc/ms_played from a platform export).
   Rows already in the database are skipped, so imports are re-runnable. */

import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

type Row = Record<string, string | number | null>;

function parseCsv(text: string): Row[] {
  const [headerLine, ...lines] = text.split(/\r?\n/).filter(Boolean);
  const header = splitCsvLine(headerLine);
  return lines.map((line) => {
    const cells = splitCsvLine(line);
    const row: Row = {};
    header.forEach((name, index) => (row[name] = cells[index] ?? null));
    return row;
  });
}

/* Minimal RFC 4180 splitter - handles quoted fields containing commas. */
function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (quoted && line[i + 1] === '"') { cell += '"'; i++; }
      else quoted = !quoted;
    } else if (char === ',' && !quoted) {
      cells.push(cell);
      cell = '';
    } else {
      cell += char;
    }
  }
  cells.push(cell);
  return cells;
}

function pick(row: Row, ...names: string[]): string | null {
  for (const name of names) {
    const value = row[name];
    if (value !== undefined && value !== null && String(value).trim() !== '') return String(value);
  }
  return null;
}

const file = process.argv[2];
const source = process.argv[3] ?? 'export';
if (!file) {
  console.error('Usage: npm run import:listening -- <path-to-export.csv|json> [source]');
  process.exit(1);
}

const text = readFileSync(resolve(file), 'utf8').trim();
const rows: Row[] = text.startsWith('[') ? JSON.parse(text) : parseCsv(text);
if (!rows.length) {
  console.error('No rows found in ' + file);
  process.exit(1);
}

const db = new DatabaseSync(resolve('data/listening.db'));
const insert = db.prepare(
  'INSERT OR IGNORE INTO plays (song, artist, album, played_at, ms_played, track_ms, skipped, source) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
);

let added = 0;
let skipped = 0;

db.exec('BEGIN');
for (const row of rows) {
  const song = pick(row, 'song', 'track_name', 'track', 'title');
  const artist = pick(row, 'artist', 'artist_name', 'artistNames', 'artist_name');
  const playedAt = pick(row, 'played_at', 'end_time_utc', 'end_time', 'playedAt', 'ts');
  if (!song || !artist || !playedAt) { skipped++; continue; }

  const msPlayed = Number(pick(row, 'ms_played', 'msPlayed', 'played_ms') ?? 0);
  const trackMs = Number(pick(row, 'track_ms', 'trackMs', 'track_duration_ms') ?? 0) || null;
  const skippedFlag = String(pick(row, 'skipped', 'skipped_any') ?? '0') === '1' ? 1 : 0;

  const result = insert.run(
    song,
    artist,
    pick(row, 'album', 'album_name'),
    new Date(playedAt).toISOString(),
    Number.isFinite(msPlayed) ? msPlayed : 0,
    trackMs,
    skippedFlag,
    source,
  );
  if (Number(result.changes) > 0) added++;
  else skipped++;
}
db.exec('COMMIT');
db.close();

console.log(`Imported ${added} new plays from ${file} (${skipped} skipped as duplicates/incomplete).`);
