// ============================================================
// Arruma o nome de um produto: "LEITE MIMOSA MEIO GORDO 1L"
// passa a ["Leite Mimosa Meio Gordo", "Mimosa, 1L"].
// O tamanho sai do nome para ser mais fácil encontrar o preço.
// ============================================================
const PEQUENAS = new Set(['de', 'da', 'do', 'das', 'dos', 'com', 'sem', 'e', 'em', 'a', 'o', 'para', 'c/', 's/', 'p/', 'ao', 'à']);
const TAMANHO = /\s*\(?\b\d+(?:[.,]\d+)?(?:\s*[x+*]\s*\d+(?:[.,]\d+)?)*\s*(?:\(\d+\)\s*)?(?:kg|gr?|mg|ml|cl|dl|lt?|un|uni|unid|doses|saquetas|rolos|capsulas|cápsulas)\b\.?\)?/gi;

const bonito = (t) => t.toLowerCase().split(/\s+/).filter(Boolean)
  .map((p, i) => (i && PEQUENAS.has(p) ? p : p[0].toUpperCase() + p.slice(1))).join(' ');

export function arrumarNome(nome, marca = '') {
  const limpo = nome.replace(/&amp;/g, '&').replace(/&quot;|&#39;/g, "'").replace(/\s+/g, ' ').trim();
  const tamanho = limpo.match(TAMANHO)?.at(-1)?.replace(/[()]/g, '').trim() ?? '';
  const sem = limpo.replace(TAMANHO, ' ').replace(/\s+/g, ' ').trim();
  return [bonito(sem.length > 2 ? sem : limpo).slice(0, 70), [bonito(marca ?? ''), tamanho.toLowerCase()].filter(Boolean).join(', ').slice(0, 50)];
}
