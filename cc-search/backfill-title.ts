import Database from 'better-sqlite3';
import { extractTitle, ensureTitleColumn } from './title.js';

const db = new Database('data/search.db');
ensureTitleColumn(db);

const rows = db.prepare('SELECT id, text FROM pages WHERE title IS NULL').all() as {
  id: number;
  text: string;
}[];

const update = db.prepare('UPDATE pages SET title = ? WHERE id = ?');
const run = db.transaction((rs: { id: number; text: string }[]) => {
  for (const r of rs) update.run(extractTitle(r.text), r.id);
});
run(rows);

const total = (db.prepare('SELECT COUNT(*) AS n FROM pages').get() as { n: number }).n;
const filled = (db.prepare('SELECT COUNT(*) AS n FROM pages WHERE title IS NOT NULL').get() as { n: number }).n;
console.log(`Titulos preenchidos: ${filled}/${total} (restante usa fallback da URL na busca)`);

db.close();
