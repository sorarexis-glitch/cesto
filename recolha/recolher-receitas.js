// ============================================================
// RECOLHA DE RECEITAS
// Todos os dias junta mais algumas receitas de cada site, até ao
// máximo. Guarda em recolha/receitas-base.json o título, os
// ingredientes e o LINK. Nunca o modo de preparação.
//
// Correr:  node recolha/recolher-receitas.js --por-site 15 --minutos 25
//
// O Serious Eats fica de fora: o site exige pagamento aos robôs.
// ============================================================
import { readFile, writeFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { lerReceita, fotoExiste } from './ler-receitas.js';

const opcao = (nome, padrao) => { const i = process.argv.indexOf('--' + nome); return i < 0 ? padrao : Number(process.argv[i + 1]); };
const SO = process.argv.includes('--so') ? process.argv[process.argv.indexOf('--so') + 1] : null; // só um site
const POR_SITE = opcao('por-site', 15);
const FIM = Date.now() + opcao('minutos', 25) * 60000;
const MAXIMO = 300; // por site
const FICHEIRO = new URL('receitas-base.json', import.meta.url);

// pausa = segundos entre páginas (o que cada site pede no robots.txt)
const SITES = {
  'SaborIntenso': { mapas: ['https://www.saborintenso.com/sitemap_1.xml.gz'], filtro: /\/f(12|16|17|64|65|66|69|70|72|74|91|95|98)\/[^/]+\/$/, pausa: 2 },
  'Food From Portugal': { mapas: ['http://www.foodfromportugal.com/post-sitemap.xml', 'http://www.foodfromportugal.com/post-sitemap2.xml', 'http://www.foodfromportugal.com/post-sitemap3.xml'], filtro: /\/recipes\/./, pausa: 2 },
  // O Gastronomias saiu: é um site antigo, sem fotografias. As receitas que já cá estavam ficam.
  '24Kitchen': { mapas: ['https://www.24kitchen.pt/sitemap.xml'], filtro: /\/receita\/./, pausa: 5 },
  'Teleculinária': { mapas: [1, 2, 3, 4, 5, 6].map((n) => `https://teleculinaria.pt/wprm_recipe-sitemap${n}.xml`), filtro: /\/receitas\/./, pausa: 2 },
  'Clara de Sousa': { mapas: ['https://claradesousa.pt/receita-sitemap.xml'], filtro: /\/receita\/./, pausa: 120 },
  'Continente Feed': { mapas: ['https://feed.continente.pt/sitemap'], filtro: /\/receitas\/./, pausa: 2 },
  'Pingo Doce Receitas': { mapas: ['', 2, 3, 4, 5].map((n) => `https://www.pingodoce.pt/recipe-sitemap${n}.xml`), filtro: /\/receitas\/[^/]+\/$/, pausa: 2 },
  'A Pitada do Pai': { mapas: ['https://www.apitadadopai.com/post-sitemap.xml', 'https://www.apitadadopai.com/post-sitemap2.xml'], filtro: /\.com\/[^/]+\/$/, pausa: 2 },
  'BBC Good Food': { mapas: ['2026-Q1', '2025-Q4', '2025-Q3', '2025-Q2', '2025-Q1', '2024-Q4'].map((q) => `https://www.bbcgoodfood.com/sitemaps/${q}-recipe.xml`), filtro: /\/recipes\/[^/]+$/, pausa: 2 },
};

// Interessam sobretudo pratos e sopas, que é o que entra no plano semanal
const PRATO = /vegan|vegetarian|tofu|seitan|tempeh|legume|frango|peru|pato|vaca|novilh|vitela|porco|lombo|costel|bife|carne|almondeg|bacalhau|salmao|atum|pescada|peixe|dourada|robalo|sardinha|polvo|lulas|choco-|camarao|marisco|arroz|massa|esparguete|macarr|lasanha|risoto|risotto|feij|grao|lentilh|sopa|caldo|creme-de|empad|omelet|ovos|legumes|quiche|caril|estufad|assad|guisad|grelhad|jardineira|strogonoff|hamburg|salada|chicken|turkey|beef|pork|lamb|cod|salmon|tuna|shrimp|prawn|fish|rice|pasta|noodle|lasagne|soup|stew|curry|bean|lentil|chickpea|egg|roast|burger|pie-|chilli|traybake|sausage/;
const VEGAN = /vegan|tofu|seitan|tempeh/;
const DOCE = /dicas|bolo|torta|doce|gelado|chocolat|mousse|pudim|biscoit|bolach|cocktail|licor|sumo|batido|compota|geleia|sobremesa|natal|pascoa|menu|eu-fiz|cake|cookie|brownie|pudding|tart|ice-cream|smoothie|muffin|dessert|mince-pie|christmas|caramel|iogurte|panqueca|crepe|pao-/;

// Só o fim do link: "pingodoce.pt" também tem "doce" lá dentro!
const slug = (u) => new URL(u).pathname;

const esperar = (s) => new Promise((r) => setTimeout(r, s * 1000));
async function abrir(url) {
  const r = await fetch(url, {
    headers: { 'User-Agent': 'cesto-app/1.0 (lista de compras familiar)', 'Accept-Language': 'pt-PT' },
    signal: AbortSignal.timeout(30000),
  });
  if (!r.ok) throw new Error('resposta ' + r.status);
  let b = Buffer.from(await r.arrayBuffer());
  if (b[0] === 0x1f && b[1] === 0x8b) b = gunzipSync(b); // mapa comprimido
  // Sites antigos usam outra forma de escrever os acentos
  const antigo = /8859|1252/i.test(r.headers.get('content-type') + b.toString('latin1', 0, 2000)) || b.toString('utf8').includes('\ufffd');
  return new TextDecoder(antigo ? 'windows-1252' : 'utf-8').decode(b);
}

// Baralha sempre da mesma maneira, para haver variedade
const baralho = (t) => { let h = 7; for (const c of t) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

const base = await readFile(FICHEIRO, 'utf8').then(JSON.parse).catch(() => ({ receitas: {}, recusadas: [] }));
const recusadas = new Set(base.recusadas);

await Promise.all(Object.entries(SITES).filter(([n]) => !SO || n === SO).map(async ([fonte, site]) => {
  const ja = Object.values(base.receitas).filter((r) => r.fonte === fonte).length;
  let faltam = Math.min(POR_SITE, MAXIMO - ja);
  let novas = 0, erros = 0;
  try {
    const links = new Set();
    for (const m of faltam > 0 ? site.mapas : []) {
      for (const [, u] of (await abrir(m).catch(() => '')).matchAll(/<loc>\s*(?:<!\[CDATA\[)?\s*([^<\]\s]+)/g)) links.add(u);
      await esperar(1);
    }
    const fila = [...links].filter((u) => site.filtro.test(u) && !base.receitas[u] && !recusadas.has(u))
      .filter((u) => site.semNome || (PRATO.test(slug(u)) && !DOCE.test(slug(u))))
      // Há poucas receitas vegan: quando aparece uma, passa à frente
      .sort((a, b) => VEGAN.test(slug(b)) - VEGAN.test(slug(a)) || baralho(a) - baralho(b));
    if (faltam > 0) console.log(`${fonte}: ${fila.length} por ver`);
    for (const url of fila) {
      if (faltam <= 0 || Date.now() + site.pausa * 1000 > FIM || erros > 5) break;
      await esperar(site.pausa);
      try {
        const r = lerReceita(await abrir(url));
        // Há sites sem o nome no link: só aqui dá para ver se é doce
        const nome = r?.titulo.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, '-') ?? '';
        if (!r || DOCE.test(nome) || (site.semNome && !PRATO.test(nome))) { recusadas.add(url); continue; }
        if (r.foto && !await fotoExiste(r.foto)) r.foto = null;
        base.receitas[url] = { fonte, ...r };
        faltam--; novas++; erros = 0;
      } catch (e) { erros++; if (/404|410/.test(e.message)) recusadas.add(url); }
    }
  } catch (e) { console.error(fonte, e.message); }
  console.log(`${fonte}: +${novas} (total ${ja + novas})${erros > 5 ? ' parou por erros' : ''}`);
}));

// Uma receita por linha, sempre pela mesma ordem
const linhas = Object.entries(base.receitas).sort(([a], [b]) => a < b ? -1 : 1)
  .map(([u, r]) => `${JSON.stringify(u)}:${JSON.stringify(r)}`).join(',\n');
await writeFile(FICHEIRO, `{"receitas":{\n${linhas}\n},\n"recusadas":${JSON.stringify([...recusadas].sort())}}\n`);
console.log('Total:', Object.keys(base.receitas).length, 'receitas');
