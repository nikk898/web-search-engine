import Database from 'better-sqlite3';
import { searchPages } from './search-core.js';

const query = process.argv.slice(2).join(' ').trim();

if (!query) {
  console.error('Uso: npx tsx search.ts <termos da busca>');
  process.exit(1);
}

const db = new Database('data/search.db', { readonly: true });

try {
  const { total, results } = searchPages(db, query);

  if (total === 0) {
    console.log('Nenhum resultado encontrado.');
  } else {
    console.log(`${total} resultado(s) para "${query}":\n`);
    results.forEach((row, i) => {
      console.log(`${i + 1}. ${row.url}`);
      console.log(`   ${row.excerpt}`);
      console.log(`   score: ${row.score.toFixed(4)}`);
    });
  }
} catch (err) {
  console.error(`Erro na busca: ${(err as Error).message}`);
  process.exitCode = 1;
} finally {
  db.close();
}
