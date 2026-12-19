// ============================================================
// PREÇOS
// Encontra, para cada artigo da lista ("leite"), o produto certo
// em cada supermercado, e faz as contas do total.
// ============================================================

export const LOJAS = { continente: 'Continente', pingodoce: 'Pingo Doce' };

// "Maçãs" -> "maca": sem acentos, sem maiúsculas, sem plural
export function palavras(texto) {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((p) => p && !['de', 'da', 'do', 'das', 'dos', 'com', 'e', 'em', 'a', 'o', 'para'].includes(p))
    .map((p) => p.length < 4 ? p : p
      .replace(/(oes|aes)$/, 'ao').replace(/ns$/, 'm')
      .replace(/([rzl])es$/, '$1').replace(/s$/, ''));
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

// O que as pessoas querem dizer quando escrevem só uma palavra.
// Dá para juntar mais linhas: "palavra simples": "o que procurar".
const ATALHOS = {
  leite: 'leite uht meio gordo', ovo: 'ovos classe', esparguete: 'massa esparguete', farinha: 'farinha trigo',
  cafe: 'café moído', agua: 'água sem gás', queijo: 'queijo flamengo', bife: 'bifes novilho',
  'carne picada': 'carne picada novilho', frango: 'frango inteiro', detergente: 'detergente loiça',
  salmao: 'lombos salmão', nata: 'natas culinária', peru: 'bifes peru',
};
// Palavras que quase nunca se quer, a não ser que se escrevam mesmo
const FORA_DO_COMUM = palavras('húmido codorniz achocolatado congelado ultracongelado bebé infantil juvenil tónica snack baby mini gourmet pizza refeições pratos');

// Dá pontos a um produto: quanto mais parecido com o pedido, mais pontos
function pontos(produto, pedido) {
  if (!pedido.every((p) => produto._tudo.has(p))) return 0; // faltam palavras: não serve
  let n = 1;
  if (produto._nome[0] === pedido[0]) n += 3;               // "Leite..." ganha a "Chocolate de leite"
  if (produto._cat.includes(pedido[0])) n += 2;             // está no corredor certo
  if (produto._nome.length <= pedido.length + 2) n += 1;    // nome simples, sem extras
  if (/^Frutas e (Legumes|Vegetais)/.test(produto.categoria)) n += 2; // fresco antes de enlatado
  if (FORA_DO_COMUM.some((p) => !pedido.includes(p) && (produto._nome.includes(p) || produto._cat.includes(p)))) n = Math.max(1, n - 4);
  return n;
}

// Para ordenar do mais barato (por litro/quilo) para o mais caro
const maisBarato = (a, b) =>
  (a.unidade && a.unidade === b.unidade ? a.precoUnidade - b.precoUnidade : 0) || a.preco - b.preco;

// Lista de produtos possíveis, os melhores primeiro
export function procurar(loja, texto, maximo = 30) {
  const escrito = palavras(texto);
  if (!loja || !escrito.length) return [];
  const atalho = ATALHOS[escrito.join(' ')];
  // Primeiro o atalho; a seguir, tudo o resto que tenha a palavra escrita
  const primeiros = atalho ? pesquisar(loja, palavras(atalho)).map((p) => ({ ...p, _pontos: p._pontos + 10 })) : [];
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

// Escolhe um produto por loja para um artigo da lista.
// Se a família já escolheu um, respeita. Senão, escolhe o mais barato,
// tentando que as embalagens sejam parecidas, para a comparação ser justa.
export function produtosDoItem(lojas, item) {
  const resultado = {};
  const automaticos = {};
  for (const [nome, loja] of Object.entries(lojas)) {
    const escolhido = loja.porId.get(item.escolhas?.[nome]);
    if (escolhido) { resultado[nome] = escolhido; continue; }
    const lista = procurar(loja, item.nome, 60);
    if (lista.length) automaticos[nome] = lista.filter((p) => p._pontos === lista[0]._pontos);
  }
  // A referência é o que a família escolheu. Se não escolheu nada, é o produto mais
  // barato que exista nas outras lojas em tamanho parecido (1 litro com 1 litro).
  const listas = Object.values(automaticos);
  const candidatos = listas.flat().sort(maisBarato);
  const referencia = Object.values(resultado)[0]
    ?? candidatos.find((c) => listas.every((l) => l.some((p) => mesmoTamanho(p, c)))) ?? candidatos[0];
  for (const [nome, lista] of Object.entries(automaticos)) {
    resultado[nome] = lista.find((p) => mesmoTamanho(p, referencia)) ?? lista[0];
  }
  return resultado;
}

// Quanto custa um artigo numa loja ("misto" = onde for mais barato)
export function custo(item, produtos, modo) {
  const qtd = Number(item.quantidade) || 1;
  if (item.preco_manual != null) return { valor: item.preco_manual * qtd, manual: true };
  const produto = modo === 'misto' ? Object.values(produtos).sort(maisBarato)[0] : produtos[modo];
  return produto ? { valor: produto.preco * qtd, produto } : null;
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
