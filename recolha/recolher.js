// ============================================================
// RECOLHA DIÁRIA DE PREÇOS
// O GitHub corre este ficheiro uma vez por dia, de graça.
// 1. Pede a cada loja a lista de categorias (o "mapa do site").
// 2. Abre cada categoria, devagar, e lê os produtos.
// 3. Guarda tudo em docs/dados/precos.json, que a app lê.
//
// Regras de boa educação com as lojas:
//  - só abrimos páginas que o robots.txt delas permite
//    (nada de pesquisa nem de páginas "?start=...");
//  - esperamos 1 segundo entre páginas.
//
// Teste rápido, só com 5 categorias por loja:
//    node recolha/recolher.js --teste
// ============================================================
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { lerContinente, lerPingoDoce } from './ler-paginas.js';

const FICHEIRO = new URL('../docs/dados/precos.json', import.meta.url);
const TESTE = process.argv.includes('--teste');
const PAUSA = 1000; // milissegundos entre páginas

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

// Abre uma página. Se falhar, tenta mais uma vez antes de desistir.
async function abrir(url) {
  for (let tentativa = 1; tentativa <= 2; tentativa++) {
    try {
      const r = await fetch(url, {
        headers: { 'User-Agent': 'cesto-app/1.0 (lista de compras familiar)', 'Accept-Language': 'pt-PT' },
        signal: AbortSignal.timeout(30000),
      });
      if (r.ok) return await r.text();
      if (r.status === 404 || r.status === 403) return null; // não existe / não querem: não insistir
    } catch { /* falha de rede: tenta outra vez */ }
    await esperar(3000);
  }
  return null;
}

// Tira todos os endereços de um mapa do site
const enderecos = (xml) => [...(xml ?? '').matchAll(/<loc>\s*([^<\s]+)/g)].map((m) => m[1].replace(/&amp;/g, '&'));

// ---------- Que categorias abrir em cada loja ----------

async function categoriasContinente() {
  const mapas = enderecos(await abrir('https://www.continente.pt/sitemap_index.xml'))
    .filter((u) => u.endsWith('-category.xml'));
  const todas = [];
  for (const m of mapas) todas.push(...enderecos(await abrir(m)));
  // Só comida, bebidas, limpeza e higiene. Brinquedos, móveis e livros ficam de fora.
  return [...new Set(todas)].filter((u) => {
    const partes = new URL(u).pathname.split('/').filter(Boolean);
    return partes[0] === 'supermercado' && partes.length >= 2
      && !/suplementos|consumiveis|ver-todos/.test(u) && !u.includes('?');
  });
}

async function categoriasPingoDoce() {
  const mapas = enderecos(await abrir('https://www.pingodoce.pt/home/sitemap_index.xml'))
    .filter((u) => u.endsWith('-product.xml'));
  const fora = /\/produtos\/(livraria|casa-e|parafarmacia|promocoes|as-nossas|pascoa|natal|santos|pingo-doce-master|animais)/;
  const pastas = new Set();
  for (const m of mapas) {
    for (const u of enderecos(await abrir(m))) {
      if (!u.includes('/produtos/') || fora.test(u)) continue;
      const pasta = u.slice(0, u.lastIndexOf('/')); // a "pasta" do produto é a categoria
      if (pasta.split('/produtos/')[1]) pastas.add(pasta);
    }
  }
  return [...pastas];
}

const LOJAS = {
  continente: { categorias: categoriasContinente, ler: lerContinente },
  pingodoce: { categorias: categoriasPingoDoce, ler: lerPingoDoce },
};

// ---------- Recolher uma loja inteira ----------
async function recolherLoja(nome) {
  const { categorias, ler } = LOJAS[nome];
  let lista = await categorias();
  console.log(`${nome}: ${lista.length} categorias`);
  if (TESTE) lista = lista.filter((u) => /leite|ovos|arroz|massa/.test(u)).slice(0, 5);

  const produtos = new Map(); // pelo número do produto, para não haver repetidos
  let falhas = 0;
  for (const url of lista) {
    const html = await abrir(url);
    const lidos = html ? ler(html) : [];
    if (!html) falhas++;
    if (TESTE) console.log(`  ${lidos.length} produtos em ${url}`);
    for (const p of lidos) produtos.set(p.id, p);
    await esperar(PAUSA);
  }
  console.log(`${nome}: ${produtos.size} produtos, ${falhas} páginas falhadas`);
  // Sempre pela mesma ordem: o GitHub só guarda o que mudou e o projeto não incha
  return [...produtos.values()].sort((a, b) => a.id.localeCompare(b.id));
}

// ---------- Programa principal ----------
const anterior = await readFile(FICHEIRO, 'utf8').then(JSON.parse).catch(() => ({ lojas: {} }));
const novo = { lojas: {} };
let houveProblema = false;

// As duas lojas ao mesmo tempo (cada uma continua a receber 1 pedido por segundo)
await Promise.all(Object.keys(LOJAS).map(async (nome) => {
  const antes = anterior.lojas[nome];
  const produtos = await recolherLoja(nome).catch((e) => { console.error(nome, e.message); return []; });
  // Rede de segurança: se vier menos de metade do costume, algo correu mal.
  // Mantemos os preços de ontem em vez de ficar sem nada.
  const minimo = TESTE ? 1 : Math.max(500, (antes?.produtos.length ?? 0) / 2);
  if (produtos.length < minimo) {
    houveProblema = true;
    console.error(`AVISO: ${nome} só deu ${produtos.length} produtos. Ficam os preços anteriores.`);
    if (antes) novo.lojas[nome] = antes;
    return;
  }
  novo.lojas[nome] = { atualizado: new Date().toISOString(), produtos };
}));

if (TESTE) {
  for (const [n, l] of Object.entries(novo.lojas)) console.log(n, l.produtos.slice(0, 3));
} else {
  // O link não vai para o ficheiro: a app não o usa e pesava muito.
  // Um produto por linha, sempre com as lojas na mesma ordem
  const texto = '{"lojas":{\n' + Object.keys(LOJAS).filter((n) => novo.lojas[n]).map((n) =>
    `"${n}":{"atualizado":"${novo.lojas[n].atualizado}","produtos":[\n${
      novo.lojas[n].produtos.map(({ link, ...p }) => JSON.stringify(p)).join(',\n')}\n]}`).join(',\n') + '\n}}\n';
  await mkdir(new URL('.', FICHEIRO), { recursive: true });
  await writeFile(FICHEIRO, texto);
  // O robô do GitHub lê esta marca, guarda o que houver e depois avisa por e-mail
  if (houveProblema) process.exitCode = 2;
}
