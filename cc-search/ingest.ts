import { createReadStream } from 'node:fs';
import { createGunzip } from 'node:zlib';
import { WARCParser } from 'warcio';
import Database from 'better-sqlite3';
import { extractTitle, ensureTitleColumn } from './title.js';

const LANG = '';
const MAX_CHARS = 20_000;
const MIN_CHARS = 200;
const BATCH = 500;

const db = new Database('data/search.db');
db.pragma('journal_mode = WAL');
db.exec(`
  CREATE TABLE IF NOT EXISTS pages (
    id   INTEGER PRIMARY KEY,
    url  TEXT UNIQUE NOT NULL,
    lang TEXT,
    title TEXT,
    text TEXT NOT NULL
  );

  CREATE VIRTUAL TABLE IF NOT EXISTS pages_fts USING fts5(
    text,
    content='pages',
    content_rowid='id',
    tokenize='unicode61 remove_diacritics 2'
  );

  CREATE TRIGGER IF NOT EXISTS pages_ai AFTER INSERT ON pages BEGIN
    INSERT INTO pages_fts(rowid, text) VALUES (new.id, new.text);
  END;
`);
// DBs antigas nao ganham a coluna pelo CREATE TABLE IF NOT EXISTS acima.
ensureTitleColumn(db);

const insert = db.prepare('INSERT OR IGNORE INTO pages (url, lang, title, text) VALUES (?, ?, ?, ?)');
const flush = db.transaction((rows: [string, string, string | null, string][]) => {
  for (const r of rows) insert.run(...r);
});

const stream = createReadStream('data/sample.warc.wet.gz').pipe(createGunzip());
const parser = new WARCParser(stream);

let seen = 0, kept = 0;
let buffer: [string, string, string | null, string][] = [];

for await (const record of parser) {
  if (record.warcType !== 'conversion') continue;
  seen++;

  const url = record.warcTargetURI;
  const lang = record.warcHeader('WARC-Identified-Content-Language') ?? '';
  if (!url || (LANG && !lang.startsWith(LANG))) continue;

  const text = (await record.contentText()).trim();
  if (text.length < MIN_CHARS) continue;

  buffer.push([url, lang, extractTitle(text), text.slice(0, MAX_CHARS)]);
  kept++;

  if (buffer.length >= BATCH) {
    flush(buffer);
    buffer = [];
    console.log(`seen: ${seen} | kept: ${kept}`);
  }
}

flush(buffer);
console.log(`END. kept: ${seen} | kept: ${kept}`);
