import type Database from 'better-sqlite3';
import { extractTitle, titleFromUrl } from './title.js';
import { collapseWhitespace, excerptToHtml } from './snippet.js';

export interface SearchResult {
  title: string;
  url: string;
  excerpt: string;
  excerptHtml: string;
  score: number;
}

export interface SearchOptions {
  limit?: number;
  offset?: number;
}

export interface SearchResponse {
  total: number;
  results: SearchResult[];
}

const COUNT_SQL = `
  SELECT COUNT(*) AS total
  FROM pages_fts
  WHERE pages_fts MATCH ?
`;

// DBs antigas ainda nao tem a coluna title: nesse caso deriva do texto na hora.
const titleColumnCache = new WeakMap<object, boolean>();

function hasTitleColumn(db: InstanceType<typeof Database>): boolean {
  let has = titleColumnCache.get(db);
  if (has === undefined) {
    const cols = db.prepare('PRAGMA table_info(pages)').all() as { name: string }[];
    has = cols.some((c) => c.name === 'title');
    titleColumnCache.set(db, has);
  }
  return has;
}

const buildSearchSql = (hasTitle: boolean) => `
  SELECT p.url,
         ${hasTitle ? 'p.title AS stored_title,' : 'NULL AS stored_title,'}
         p.text,
         snippet(pages_fts, 0, '[', ']', '...', 15) AS excerpt,
         bm25(pages_fts) AS score
  FROM pages_fts
  JOIN pages p ON p.id = pages_fts.rowid
  WHERE pages_fts MATCH ?
  ORDER BY score
  LIMIT ? OFFSET ?
`;

interface SearchRow extends Omit<SearchResult, 'title' | 'excerptHtml'> {
  stored_title: string | null;
  text: string;
}

const toMatch = (q: string) =>
  q.split(/\s+/).filter(Boolean).map((t) => `"${t.replace(/"/g, '""')}"`).join(' ');

export function searchPages(
  db: InstanceType<typeof Database>,
  query: string,
  { limit = 10, offset = 0 }: SearchOptions = {},
): SearchResponse {
  const match = toMatch(query);
  if (!match) return { total: 0, results: [] };

  const safeLimit = Number.isFinite(limit)
    ? Math.min(100, Math.max(1, Math.floor(limit)))
    : 10;
  const safeOffset = Number.isFinite(offset) ? Math.max(0, Math.floor(offset)) : 0;

  const { total } = db.prepare(COUNT_SQL).get(match) as { total: number };
  const rows = db.prepare(buildSearchSql(hasTitleColumn(db))).all(match, safeLimit, safeOffset) as SearchRow[];

  const results: SearchResult[] = rows.map(({ stored_title, text, excerpt, ...row }) => {
    const plain = collapseWhitespace(excerpt);
    return {
      title: stored_title?.trim() || extractTitle(text) || titleFromUrl(row.url),
      url: row.url,
      excerpt: plain,
      excerptHtml: excerptToHtml(plain),
      score: row.score,
    };
  });

  return { total, results };
}
