// ============================================================
// NOMES E CÓDIGOS DE BARRAS DO AUCHAN
// Serve só para o scan saber o nome do que se leu (não se usam os preços).
// Cada página de produto traz o código e o nome. São uns 20 mil, por isso
// abrem-se aos poucos e vai-se juntando em
//    docs/dados/nomes-lojas.json   { "560…": ["nome", "marca, tamanho"] }
//
// Correr:  node recolha/recolher-nomes.js --maximo 1500
// ============================================================
import { readFile, writeFile } from 'node:fs/promises';
import { codigoValido } from '../docs/codigos.js';
import { arrumarNome } from './arrumar-nome.js';

const opcao = (nome, padrao) => { const i = process.argv.indexOf(nome); return i > 0 ? Number(process.argv[i + 1]) : padrao; };
const MAXIMO = opcao('--maximo', 1500);
const ESPERA = opcao('--espera', 1000); // milésimos de segundo entre páginas, para não incomodar o site
const FICHEIRO = new URL('../docs/dados/nomes-lojas.json', import.meta.url);
const VISTOS = new URL('nomes-vistos.json', import.meta.url); // números dos produtos já abertos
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

const nomes = await ler(FICHEIRO, {});
const vistos = new Set(await ler(VISTOS, []));

// O mapa do site dá o endereço de todos os produtos. Só interessa o que se compra
// num supermercado, e primeiro o que se compra mais
const SECCOES = [/\/alimentacao\//, /\/(congelados|limpeza-e-cuidados-do-lar)\//, /\/produtos-frescos\//, /\/bebidas-e-garrafeira\/(?!garrafeira)/,
  /\/beleza-e-higiene\/(?!maquilhagem)/, /\/(biologicos-e-alternativas|o-mundo-do-bebe)\//, /\/animais\/(caes|gatos)/, /\/bebidas-e-garrafeira\/garrafeira/];
const fila = [];
for (const n of [0, 1]) {
  const mapa = await abrir(`https://www.auchan.pt/sitemap_${n}-product.xml`);
  for (const [, u] of mapa.matchAll(/<loc>\s*([^<\s]+)/g)) {
    const id = u.match(/\/(\d+)\.html$/)?.[1];
    const vez = SECCOES.findIndex((r) => r.test(u));
    if (id && vez >= 0 && !vistos.has(id)) fila.push({ id, u, vez });
  }
  await esperar(ESPERA);
}
fila.sort((a, b) => a.vez - b.vez);
console.log(`${fila.length} produtos por ver`);

async function guardar() {
  await writeFile(FICHEIRO, '{\n' + Object.keys(nomes).sort().map((c) => `${JSON.stringify(c)}:${JSON.stringify(nomes[c])}`).join(',\n') + '\n}\n');
  await writeFile(VISTOS, JSON.stringify([...vistos]) + '\n');
}

let feitos = 0, novos = 0, erros = 0;
for (const { id, u } of fila.slice(0, MAXIMO)) {
  try {
    const pagina = await abrir(u);
    // A ficha do produto vem num bloco feito para os motores de busca
    for (const [, bloco] of pagina.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      let p; try { p = JSON.parse(bloco); } catch { continue; }
      if (p['@type'] !== 'Product' || !p.name) continue;
      const codigo = String(p.gtin ?? '').length === 12 ? '0' + p.gtin : String(p.gtin ?? '');
      if (codigoValido(codigo)) { nomes[codigo] = arrumarNome(p.name, p.brand?.name); novos++; }
    }
    vistos.add(id);
    erros = 0;
  } catch (e) {
    if (e.codigo === 404 || e.codigo === 410) vistos.add(id);
    else if (++erros >= 5) { console.error('Parei: o site não está a responder.', e.message); break; }
  }
  if (++feitos % 200 === 0) { await guardar(); console.log(`${feitos} vistos, ${novos} códigos`); }
  await esperar(ESPERA);
}
await guardar();
console.log(`+${novos} códigos (total ${Object.keys(nomes).length})`);
