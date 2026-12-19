// ============================================================
// LER RECEITAS
// Recebe a página de uma receita e tira só os FACTOS: título,
// ingredientes, pessoas e tempo. O modo de preparação NÃO é
// guardado: para cozinhar, a app abre a receita no site original.
// ============================================================
import { limparTexto } from './ler-paginas.js';

// "PT1H10M" -> 70 minutos
export function lerTempo(t) {
  const m = String(t ?? '').match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/);
  const total = m ? (Number(m[2]) || 0) * 60 + (Number(m[3]) || 0) : 0;
  return total > 0 && total < 1440 ? total : null;
}

// Que aparelhos a receita usa? (procura palavras na página, não guarda o texto)
const APARELHOS = {
  forno: /\b(pre-?aqueca|leve ao forno|no forno|ao forno|forno a|preheat|heat (the )?oven|in the oven)\b/i,
  airfryer: /air ?fryer|fritadeira de ar/i,
  robot: /\b(bimby|thermomix|robot de cozinha|my ?cook|yammi)\b/i,
  microondas: /micro-?ondas|microwave/i,
};
const semAcentos = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// Procura a ficha "Recipe" que muitos sites trazem escondida para o Google
function fichaGoogle(html) {
  const procurar = (x) => {
    if (!x || typeof x !== 'object') return null;
    if ([x['@type']].flat().includes('Recipe')) return x;
    for (const v of Object.values(x)) { const r = procurar(v); if (r) return r; }
    return null;
  };
  for (const [, texto] of html.matchAll(/<script[^>]*ld\+json[^>]*>([\s\S]*?)<\/script>/g)) {
    try { const r = procurar(JSON.parse(texto.replace(/[\n\r\t]+/g, ' '))); if (r) return r; } catch { /* ficha estragada */ }
  }
  return null;
}

// Para sites sem ficha: as linhas entre "Ingredientes" e "Preparação"
function ingredientesDoTexto(texto) {
  const linhas = texto.split('\n').map((l) => l.trim()).filter(Boolean);
  const inicio = linhas.findIndex((l, i) => /^ingredientes\b.{0,30}$/i.test(l) && linhas[i + 1]?.length < 140);
  if (inicio < 0) return [];
  const lista = [];
  for (const l of linhas.slice(inicio + 1, inicio + 45)) {
    if (/^(passos|prepara|modo|confe[cç]|instru|m[eé]todo|elabora|notas|dica|v[ií]deo)/i.test(l)) return lista;
    if (l.length < 140) lista.push(l);
  }
  return []; // nunca apareceu a preparação: não era mesmo uma lista de ingredientes
}

// O ENDEREÇO da fotografia que o próprio site indica para partilhar.
// A foto não é copiada: a app mostra-a a partir do site original.
export function lerFoto(html, ficha = fichaGoogle(html)) {
  const meta = [...html.matchAll(/<meta\b[^>]*>/gi)].map((m) => m[0]).find((m) => /(property|name)=["']og:image["']/i.test(m));
  const daFicha = [ficha?.image].flat()[0];
  const foto = meta?.match(/content=["']([^"']+)/i)?.[1] ?? (typeof daFicha === 'string' ? daFicha : daFicha?.url);
  if (!/^https?:\/\//.test(foto ?? '') || /logo|placeholder|default/i.test(foto)) return null;
  return foto.replace(/&amp;/g, '&').replace(/^http:/, 'https:');
}

// A fotografia ainda existe? Há páginas antigas que apontam para imagens já apagadas
export async function fotoExiste(foto) {
  try {
    const r = await fetch(foto, { method: 'HEAD', headers: { 'User-Agent': 'cesto-app/1.0 (lista de compras familiar)' }, signal: AbortSignal.timeout(20000) });
    return r.status !== 404 && r.status !== 410;
  } catch { return true; } // falha de rede: na dúvida, fica
}

export function lerReceita(html) {
  const ficha = fichaGoogle(html);
  const corpo = html.replace(/<head[\s\S]*?<\/head>/i, '').replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, '');
  const texto = corpo.replace(/\s+/g, ' ').replace(/<\/(li|p|div|h\d|tr|ul|span)>|<br[^>]*>/gi, '\n')
    .split('\n').map(limparTexto).join('\n');
  const titulo = limparTexto(ficha?.name ?? html.match(/property="og:title" content="([^"]*)"/i)?.[1]
    ?? html.match(/<title[^>]*>([^<]*)/i)?.[1] ?? '').replace(/^Receitas - /, '').replace(/\s+[-|–]\s+[^-|–]*$/, '').slice(0, 110);
  const brutos = ficha?.recipeIngredient?.length ? [ficha.recipeIngredient].flat() : ingredientesDoTexto(texto);
  const ingredientes = brutos.map((i) => limparTexto(String(i)).replace(/^[-•*–]\s*/, '').slice(0, 140))
    .filter((i) => i.length > 1 && !/:$/.test(i)).slice(0, 30);
  if (!titulo || ingredientes.length < 3) return null;
  const pessoas = Number(String([ficha?.recipeYield ?? ''].flat()[0]).match(/\d+/)?.[0]
    ?? texto.match(/(\d{1,2})\s*\n?\s*(?:pessoas|por[cç][oõ]es|doses|servings)/i)?.[1]);
  const tudo = semAcentos(`${titulo} ${texto}`);
  return {
    titulo, ingredientes, foto: lerFoto(html, ficha),
    pessoas: pessoas >= 1 && pessoas <= 20 ? pessoas : null,
    minutos: lerTempo(ficha?.totalTime) ?? lerTempo(ficha?.prepTime),
    aparelhos: Object.keys(APARELHOS).filter((a) => APARELHOS[a].test(a === 'forno' ? tudo : semAcentos(titulo))),
  };
}
