// ============================================================
// CÓDIGOS DE BARRAS DO CONTINENTE
// Cada página de produto traz o código de barras. São mais de 10 mil,
// por isso o robô abre só algumas por dia, devagar, e vai juntando em
// docs/dados/codigos.json:  { "5601…": "número do produto" }
//
// Correr:  node recolha/recolher-codigos.js --maximo 900
// ============================================================
import { readFile, writeFile } from 'node:fs/promises';

const i = process.argv.indexOf('--maximo');
const MAXIMO = i > 0 ? Number(process.argv[i + 1]) : 900;
const FICHEIRO = new URL('../docs/dados/codigos.json', import.meta.url);
const VISTOS = new URL('codigos-vistos.json', import.meta.url); // produtos já abertos
const ler = (f, padrao) => readFile(f, 'utf8').then(JSON.parse).catch(() => padrao);
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

async function abrir(url) {
  const r = await fetch(url, {
    headers: { 'User-Agent': 'cesto-app/1.0 (lista de compras familiar)', 'Accept-Language': 'pt-PT' },
    signal: AbortSignal.timeout(30000),
  });
  if (!r.ok) throw Object.assign(new Error('resposta ' + r.status), { codigo: r.status });
  return r.text();
}
const enderecos = (xml) => [...xml.matchAll(/<loc>\s*([^<\s]+)/g)].map((m) => m[1]);

const codigos = await ler(FICHEIRO, {});
const vistos = new Set(await ler(VISTOS, []));
const { lojas } = JSON.parse(await readFile(new URL('../docs/dados/precos.json', import.meta.url), 'utf8'));

// O mapa do site dá o endereço de cada produto; o número está no fim
const links = new Map();
for (const mapa of enderecos(await abrir('https://www.continente.pt/sitemap_index.xml')).filter((u) => /-product\.xml$/.test(u))) {
  for (const u of enderecos(await abrir(mapa))) {
    const id = u.match(/-(\d+)\.html$/)?.[1];
    if (id) links.set(id, u);
  }
  await esperar(1000);
}

// Primeiro o que mais se compra
const ORDEM = [/mercearia/i, /bebida|garrafeira/i, /latic|ovos/i, /congelad/i, /padaria|charcutaria|queijo/i, /limpeza|higiene/i];
const vez = (p) => { const n = ORDEM.findIndex((r) => r.test(p.categoria)); return n < 0 ? ORDEM.length : n; };
const fila = lojas.continente.produtos.filter((p) => links.has(p.id) && !vistos.has(p.id)).sort((a, b) => vez(a) - vez(b));
console.log(`${fila.length} produtos por ver`);

// Guarda a meio, para não se perder nada se for interrompido
async function guardar() {
  await writeFile(FICHEIRO, '{\n' + Object.entries(codigos).map(([c, id]) => `"${c}":"${id}"`).join(',\n') + '\n}\n');
  await writeFile(VISTOS, JSON.stringify([...vistos]) + '\n');
}

let novos = 0, erros = 0, feitos = 0;
for (const p of fila.slice(0, MAXIMO)) {
  try {
    const gtin = (await abrir(links.get(p.id))).match(/"gtin(?:13|8|12)?"\s*:\s*"(\d{8,13})"/)?.[1];
    if (gtin) { codigos[gtin.length === 12 ? '0' + gtin : gtin] = p.id; novos++; }
    vistos.add(p.id);
    erros = 0;
  } catch (e) {
    if (e.codigo === 404) vistos.add(p.id);
    else if (++erros >= 5) { console.error('Parei: o site não está a responder.', e.message); break; }
  }
  if (++feitos % 200 === 0) { await guardar(); console.log(`${feitos} vistos`); }
  await esperar(1000);
}
await guardar();
console.log(`+${novos} códigos (total ${Object.keys(codigos).length})`);
