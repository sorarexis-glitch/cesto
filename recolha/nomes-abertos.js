// ============================================================
// NOMES DOS PRODUTOS VENDIDOS EM PORTUGAL
// A Open Food Facts é uma base livre e grátis, feita por voluntários
// (licença ODbL). Oferece um ficheiro com tudo; aqui lê-se esse ficheiro
// aos bocados, sem o guardar, e ficam só os produtos de Portugal:
//    docs/dados/nomes.json   { "560…": ["nome", "marca, tamanho"] }
//
// Correr:  node recolha/nomes-abertos.js
// ============================================================
import { writeFile } from 'node:fs/promises';
import { createGunzip } from 'node:zlib';
import { Readable } from 'node:stream';
import { createInterface } from 'node:readline';
import { codigoValido } from '../docs/codigos.js';

const ENDERECO = 'https://static.openfoodfacts.org/data/en.openfoodfacts.org.products.csv.gz';
const r = await fetch(ENDERECO, { headers: { 'User-Agent': 'cesto-app/1.0 (lista de compras familiar)' } });
if (!r.ok) throw new Error('resposta ' + r.status);
const linhas = createInterface({ input: Readable.fromWeb(r.body).pipe(createGunzip()), crlfDelay: Infinity });

let colunas = null, lidas = 0;
const produtos = {}, intermarche = new Set();
for await (const linha of linhas) {
  const campos = linha.split('\t');
  if (!colunas) { colunas = Object.fromEntries(campos.map((c, i) => [c, i])); continue; }
  lidas++;
  const ler = (c) => (campos[colunas[c]] ?? '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  const lojas = ler('stores').toLowerCase();
  // Vendido em Portugal, ou com código português (começa por 560)
  let codigo = ler('code');
  if (!/portugal/i.test(ler('countries_tags')) && !codigo.startsWith('560')) continue;
  if (codigo.length === 12) codigo = '0' + codigo;
  const nome = ler('product_name') || ler('generic_name');
  if (!codigoValido(codigo) || nome.length < 2) continue;
  const marca = ler('brands').split(',')[0];
  produtos[codigo] = [nome.slice(0, 70), [marca, ler('quantity')].filter(Boolean).join(', ').slice(0, 50)];
  if (/intermarch/.test(lojas + marca.toLowerCase())) intermarche.add(codigo);
}
const total = Object.keys(produtos).length;
if (total < 5000) throw new Error(`Só ${total} produtos: algo falhou, fica a lista antiga`);
await writeFile(new URL('../docs/dados/nomes.json', import.meta.url),
  '{\n' + Object.keys(produtos).sort().map((c) => `${JSON.stringify(c)}:${JSON.stringify(produtos[c])}`).join(',\n') + '\n}\n');
console.log(`${lidas} produtos lidos, ${total} de Portugal, ${intermarche.size} ligados ao Intermarché`);
