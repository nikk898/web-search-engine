import type Database from 'better-sqlite3';

export interface SearchResult {
  url: string;
  excerpt: string;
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

const SEARCH_SQL = `
  SELECT p.url,
         snippet(pages_fts, 0, '[', ']', '...', 15) AS excerpt,
         bm25(pages_fts) AS score
  FROM pages_fts
  JOIN pages p ON p.id = pages_fts.rowid
  WHERE pages_fts MATCH ?
  ORDER BY score
  LIMIT ? OFFSET ?
`;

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
  const results = db.prepare(SEARCH_SQL).all(match, safeLimit, safeOffset) as SearchResult[];

  return { total, results };
}
