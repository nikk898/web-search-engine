// O texto vem de paginas de terceiros: antes de ir para a UI, precisa ser
// escapado. A ordem importa: escapa primeiro, depois troca [termo] por <mark>.

export function collapseWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);
}

export function excerptToHtml(excerpt: string): string {
  return escapeHtml(collapseWhitespace(excerpt)).replace(
    /\[([^\]]+)\]/g,
    '<mark>$1</mark>',
  );
}
