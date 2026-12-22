import type Database from 'better-sqlite3';

const MAX_LINES = 10;
const MIN_LEN = 3;
const MAX_LEN = 120;

const BOILERPLATE_RE =
  /(cookies?|consent|accept all|we use cookies|skip to|jump to|ir al contenido|ana içeriğe|sign in|log in|log-in|subscribe|newsletter|advertis|enable javascript|javascript (is )?(required|disabled)|privacy policy|terms of (use|service)|follow us|share this|please wait|carregando)/i;

const NAV_LABELS = new Set([
  'menu', 'main menu', 'home', 'homepage', 'home page', 'search',
  'close', 'toggle navigation', 'sign up', 'register', 'login', 'prev', 'next',
]);

// filtro do titulo

function isCleanTitle(line: string): boolean {
  if (line.length < MIN_LEN || line.length > MAX_LEN) return false;
  if (!/\p{L}/u.test(line)) return false;
  if (BOILERPLATE_RE.test(line)) return false;
  if (line.length <= 20 && NAV_LABELS.has(line.toLowerCase())) return false;
  if (line === line.toUpperCase() && !/\s/.test(line)) return false;
  if (line.endsWith(':') && line.length < 40) return false;
  if (line.endsWith(',') || line.endsWith(';')) return false; /
  if (line.endsWith('...') || line.endsWith('…')) return false;
  if ((line.match(/>/g) ?? []).length >= 2) return false;
  const separators = (line.match(/[|•·»›]/g) ?? []).length;
  if (separators >= 3) return false;
  if (/\S+@\S+\.\S+/.test(line) && line.split(/\s+/).length <= 2) return false; // email solto
  return true;
}

export function extractTitle(text: string): string | null {
  let seen = 0;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim().replace(/\s+/g, ' ');
    if (!line) continue;
    if (++seen > MAX_LINES) break;
    if (isCleanTitle(line)) return line;
  }
  return null;
}

export function titleFromUrl(url: string): string {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, '');
    const segments = u.pathname.split('/').filter(Boolean);
    for (const seg of [...segments].reverse()) {
      let decoded = seg;
      try {
        decoded = decodeURIComponent(seg);
      } catch {
      }
      const cleaned = decoded
        .replace(/\.[a-z0-9]{1,6}$/i, '')
        .replace(/[-_]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (cleaned.length >= MIN_LEN && /\p{L}/u.test(cleaned)) return cleaned;
    }
    return host || url.slice(0, 80);
  } catch {
    return url.slice(0, 80);
  }
}

export function ensureTitleColumn(db: InstanceType<typeof Database>): void {
  const cols = db.prepare('PRAGMA table_info(pages)').all() as { name: string }[];
  if (!cols.some((c) => c.name === 'title')) {
    db.exec('ALTER TABLE pages ADD COLUMN title TEXT');
  }
}
