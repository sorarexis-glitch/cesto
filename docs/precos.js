// ============================================================
// PREÇOS
// Encontra, para cada artigo da lista ("leite"), o produto certo
// em cada supermercado, e faz as contas do total.
// ============================================================

import { INGREDIENTES } from './ingredientes.js';

// Lojas com preços automáticos
export const LOJAS = { continente: 'Continente', pingodoce: 'Pingo Doce' };
// Todas, incluindo a que só tem os preços que a família escreve
export const NOMES = { ...LOJAS, intermarche: 'Intermarché' };

// "Maçãs" -> "maca": sem acentos, sem maiúsculas, sem plural
export function palavras(texto) {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((p) => p && !['de', 'da', 'do', 'das', 'dos', 'com', 'e', 'em', 'a', 'o', 'para'].includes(p))
    .map((p) => p.length < 4 ? p : p
      .replace(/(oes|aes)$/, 'ao').replace(/ns$/, 'm')
      .replace(/([aeiou][rzl])es$/, '$1').replace(/s$/, ''));
}

// Prepara os produtos para pesquisas rápidas (faz-se uma vez, ao abrir)
export function preparar(dados) {
  const lojas = {};
  for (const nome of Object.keys(LOJAS)) {
    const loja = dados?.lojas?.[nome];
    if (!loja) continue;
    const produtos = loja.produtos.map((p) => ({
      ...p, loja: nome,
      _nome: palavras(p.nome), _tudo: new Set(palavras(`${p.nome} ${p.marca}`)), _cat: palavras(p.categoria),
    }));
    lojas[nome] = { atualizado: loja.atualizado, produtos, porId: new Map(produtos.map((p) => [p.id, p])) };
  }
  return lojas;
}

// Uma loja feita com os preços que a família escreveu ao ler os códigos
// codigos: { "560…": "leite" }   precos: { "560…": { preco, quando } }
export function lojaDaFamilia(nomeLoja, codigos, precos) {
  const produtos = Object.entries(precos).filter(([c]) => codigos[c]).map(([c, p]) => ({
    id: c, loja: nomeLoja, nome: codigos[c], marca: '', embalagem: `visto a ${p.quando.split('-').reverse().slice(0, 2).join('/')}`,
    preco: p.preco, precoUnidade: null, unidade: '', categoria: '',
    _nome: palavras(codigos[c]), _tudo: new Set(palavras(codigos[c])), _cat: [],
  }));
  if (!produtos.length) return null;
  const atualizado = Object.values(precos).map((p) => p.quando).sort().at(-1);
  return { atualizado, produtos, porId: new Map(produtos.map((p) => [p.id, p])), daFamilia: true };
}

// O que as pessoas querem dizer quando escrevem só uma palavra ("ovos" = ovos de galinha).
// Vem do dicionário de ingredientes. Cada um pode ter várias pesquisas, por ordem de preferência.
const ATALHOS = new Map();
for (const ing of INGREDIENTES) ATALHOS.set(palavras(ing.nome).join(' '), ing.procura.split(';'));
for (const [nome, procura] of Object.entries({
  cafe: 'café moído', agua: 'água sem gás', queijo: 'queijo flamengo', bife: 'bifes novilho;bife novilho',
  detergente: 'detergente loiça', atum: 'atum óleo', iogurte: 'iogurte natural', nata: 'natas culinária',
  farinha: 'farinha trigo', salsicha: 'salsichas lata', vinho: 'vinho tinto', esparguete: 'massa esparguete',
})) ATALHOS.set(nome, procura.split(';'));

const eAtalho = (nome) => ATALHOS.has(palavras(nome).join(' '));

// Palavras que quase nunca se quer, a não ser que se escrevam mesmo
const FORA_DO_COMUM = palavras('húmido codorniz achocolatado bebé infantil juvenil tónica snack baby mini gourmet pizza refeições pratos chá infusão tisana gelatina néctar caramelos biscoitos crocantes rissóis lava spray gelado refresco aperitivo sidra ambientador baunilhado');
const CONGELADO = palavras('congelado ultracongelado');

// Dá pontos a um produto: quanto mais parecido com o pedido, mais pontos
function pontos(produto, pedido) {
  if (!pedido.every((p) => produto._tudo.has(p))) return 0; // faltam palavras: não serve
  let n = 1;
  if (produto._nome[0] === pedido[0]) n += 3;               // "Leite..." ganha a "Chocolate de leite"
  if (produto._cat.includes(pedido[0])) n += 2;             // está no corredor certo
  if (produto._nome.length <= pedido.length + 2) n += 1;    // nome simples, sem extras
  if (/^Frutas e (Legumes|Vegetais)/.test(produto.categoria)) n += 2; // fresco antes de enlatado
  if (CONGELADO.some((p) => !pedido.includes(p) && produto._nome.includes(p))) n = Math.max(1, n - 2); // fresco primeiro
  if (FORA_DO_COMUM.some((p) => !pedido.includes(p) && (produto._nome.includes(p) || produto._cat.includes(p)))) n = Math.max(1, n - 4) - 0.5; // meio ponto a menos = "fora do comum"
  return n;
}

// Para ordenar do mais barato (por litro/quilo) para o mais caro
const maisBarato = (a, b) =>
  (a.unidade && a.unidade === b.unidade ? a.precoUnidade - b.precoUnidade : 0) || a.preco - b.preco;

// Lista de produtos possíveis, os melhores primeiro
export function procurar(loja, texto, maximo = 30) {
  const escrito = palavras(texto);
  if (!loja || !escrito.length) return [];
  // Primeiro o atalho; a seguir, tudo o resto que tenha a palavra escrita
  let primeiros = [];
  for (const pesquisa of ATALHOS.get(escrito.join(' ')) ?? []) {
    const pedido = palavras(pesquisa);
    // Tem de ser mesmo aquele produto: nada de "chá de gengibre" quando se quer gengibre
    primeiros = pesquisar(loja, pedido).map((p) => ({ ...p, _pontos: p._pontos + 10 }))
      .filter((p) => (pedido.some((x) => FORA_DO_COMUM.includes(x)) || p._pontos % 1 === 0) && p._nome.slice(0, 4).includes(pedido[0]));
    if (primeiros.length) break;
  }
  const vistos = new Set(primeiros.map((p) => p.id));
  return [...primeiros, ...pesquisar(loja, escrito).filter((p) => !vistos.has(p.id))].slice(0, maximo);
}

function pesquisar(loja, pedido) {
  return loja.produtos
    .map((p) => ({ p, n: pontos(p, pedido) }))
    .filter((x) => x.n)
    .sort((a, b) => b.n - a.n || maisBarato(a.p, b.p))
    .slice(0, 60)
    .map((x) => ({ ...x.p, _pontos: x.n }));
}

// Tamanho da embalagem (6 € a 1 €/l = 6 litros)
const tamanho = (p) => (p?.precoUnidade ? p.preco / p.precoUnidade : null);
export function mesmoTamanho(a, b) {
  if (!tamanho(a) || !tamanho(b) || a.unidade !== b.unidade) return false;
  const r = tamanho(a) / tamanho(b);
  return r > 0.75 && r < 1.34;
}

// ---------- Artigos que vêm de receitas ("600 g de cebola") ----------
// Quantas embalagens é preciso comprar? Fruta e legumes a peso compram-se à medida (0,6 kg).
export function quantas(produto, gramas) {
  if (!gramas) return 1;
  let peso = tamanho(produto);                              // em quilos, litros ou unidades
  if (!peso) return 1;
  if (!/^(kg|l)$/i.test(produto.unidade)) {
    if (!produto._nome.includes('ovo')) return 1;           // ex.: cubos de caldo: 1 caixa chega
    peso *= 0.06;                                           // um ovo tem uns 60 g
  }
  const n = gramas / 1000 / peso;
  if (/a peso/.test(produto.embalagem)) return Math.max(0.1, Math.ceil(n * 10 - 0.01) / 10);
  return Math.max(1, Math.ceil(n - 0.15));                  // faltar um bocadinho não obriga a comprar outra
}
const custoGramas = (p, gramas) => p.preco * quantas(p, gramas);

// Os produtos que servem para um ingrediente numa loja (guardados, para ser rápido)
export function produtosDoIngrediente(loja, nome) {
  loja.memoria ??= new Map();
  if (!loja.memoria.has(nome)) {
    const lista = procurar(loja, nome, 60).filter((p) => !eAtalho(nome) || p._pontos > 10);
    loja.memoria.set(nome, lista.filter((p) => p._pontos === lista[0]._pontos));
  }
  return loja.memoria.get(nome);
}
// O produto que fica mais barato para a quantidade que a receita pede
export function melhorPara(loja, nome, gramas) {
  return produtosDoIngrediente(loja, nome)
    .reduce((m, p) => (!m || custoGramas(p, gramas) < custoGramas(m, gramas) ? p : m), null);
}

// Escolhe um produto por loja para um artigo da lista.
// Se a família já escolheu um, respeita. Senão, escolhe o mais barato,
// tentando que as embalagens sejam parecidas, para a comparação ser justa.
export function produtosDoItem(lojas, item) {
  const resultado = {};
  const automaticos = {};
  for (const [nome, loja] of Object.entries(lojas)) {
    const escolhido = loja.porId.get(item.escolhas?.[nome]);
    if (escolhido) { resultado[nome] = escolhido; continue; }
    if (item.gramas) {
      const p = melhorPara(loja, item.nome, Number(item.gramas));
      if (p) resultado[nome] = p;
      continue;
    }
    let lista = procurar(loja, item.nome, 60);
    // Ingrediente conhecido mas que a loja não tem: melhor não pôr preço do que inventar
    if (eAtalho(item.nome)) lista = lista.filter((p) => p._pontos > 10);
    if (lista.length) automaticos[nome] = lista.filter((p) => p._pontos === lista[0]._pontos);
  }
  // A referência é o que a família escolheu. Se não escolheu nada, é o produto mais
  // barato que exista nas outras lojas em tamanho parecido (1 litro com 1 litro).
  const listas = Object.values(automaticos);
  const candidatos = listas.flat().sort(maisBarato);
  const referencia = Object.values(resultado)[0]
    ?? candidatos.find((c) => tamanho(c) && listas.every((l) => l.some((p) => !tamanho(p) || mesmoTamanho(p, c)))) ?? candidatos[0];
  for (const [nome, lista] of Object.entries(automaticos)) {
    resultado[nome] = lista.find((p) => mesmoTamanho(p, referencia)) ?? lista[0];
  }
  return resultado;
}

// Quanto custa um artigo numa loja ("misto" = onde for mais barato)
export function custo(item, produtos, modo) {
  const qtd = Number(item.quantidade) || 1;
  if (item.preco_manual != null) return { valor: item.preco_manual * qtd, manual: true };
  const gramas = Number(item.gramas) || 0;
  const ordem = gramas ? (a, b) => custoGramas(a, gramas) - custoGramas(b, gramas) : maisBarato;
  const produto = modo === 'misto' ? Object.values(produtos).sort(ordem)[0] : produtos[modo];
  if (!produto) return null;
  const embalagens = gramas ? quantas(produto, gramas) : qtd;
  return { valor: produto.preco * embalagens, produto, embalagens };
}

// Soma a lista toda numa loja
export function total(itens, produtosPorItem, modo) {
  const r = { tudo: 0, noCarrinho: 0, semPreco: 0 };
  for (const item of itens) {
    const c = custo(item, produtosPorItem.get(item.id) ?? {}, modo);
    if (!c) { r.semPreco++; continue; }
    r.tudo += c.valor;
    if (item.riscado) r.noCarrinho += c.valor;
  }
  return r;
}

export const euros = (n) => n.toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' });
