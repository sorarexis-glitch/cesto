// ============================================================
// CÓDIGOS DE BARRAS: as contas (a câmara está no ecra-camara.js)
// ============================================================
import { palavras } from './precos.js';
import { lerIngrediente } from './ingredientes.js';

// O último algarismo de um código serve para confirmar os outros
export function codigoValido(codigo) {
  if (!/^(\d{8}|\d{12}|\d{13})$/.test(codigo)) return false;
  const n = [...codigo].map(Number);
  const controlo = n.pop();
  const soma = n.reverse().reduce((s, x, i) => s + x * (i % 2 ? 1 : 3), 0);
  return (10 - (soma % 10)) % 10 === controlo;
}

// Como o código é guardado. Nos artigos pesados na loja (queijo, carne…) o código
// começa por 2 e traz o peso ou o preço no fim: guarda-se só a parte do produto.
export function chave(codigo) {
  const c = codigo.length === 12 ? '0' + codigo : codigo;
  return c.length === 13 && c[0] === '2' ? c.slice(0, 7) : c;
}

export const mesmoNome = (a, b) => palavras(a).join(' ') === palavras(b).join(' ');

// Que artigos da lista podem ser este produto? Os mais prováveis primeiro.
// nomesDosProdutos: Map de item.id para o nome dos produtos escolhidos nas lojas
export function parecidos(nomeProduto, itens, nomesDosProdutos = new Map()) {
  const lido = palavras(nomeProduto);
  if (!lido.length) return [];
  return itens.map((item) => {
    const pedido = palavras(item.nome);
    const todas = pedido.length > 0 && pedido.every((p) => lido.includes(p));
    let n = todas ? 10 + pedido.length + (lido[0] === pedido[0] ? 3 : 0) : 0; // "leite" está em "Leite Meio-Gordo"
    // Ou então parece-se muito com o produto escolhido na loja
    const escolhido = new Set(palavras(nomesDosProdutos.get(item.id) ?? ''));
    const iguais = lido.filter((p) => escolhido.has(p)).length;
    if (iguais / lido.length >= 0.6) n += 5 * (iguais / lido.length);
    return { item, n };
  }).filter((x) => x.n).sort((a, b) => b.n - a.n).map((x) => x.item);
}

// Há um artigo da lista que é este produto, sem dúvida? Então nem se pergunta.
// "Leite Meio-Gordo" é o "leite" da lista; "Leite de coco" ou "Chocolate de leite" não.
export function obvio(nomeProduto, itens) {
  const lido = palavras(nomeProduto);
  const produto = lerIngrediente(nomeProduto)?.nome;
  const certos = itens.filter((i) => {
    const pedido = palavras(i.nome);
    const ingrediente = lerIngrediente(i.nome)?.nome;
    return pedido.length && pedido[0] === lido[0] && pedido.every((p) => lido.includes(p))
      && (!produto || !ingrediente || produto === ingrediente);
  });
  return certos.length === 1 ? certos[0] : null;
}

// Código desconhecido: produtos com o código quase igual. Os primeiros algarismos são
// da empresa, e cada empresa numera os produtos de seguida. Por isso, os códigos
// vizinhos costumam ser da mesma marca e do mesmo género.
// listas: vários { codigo: [nome, marca] }. Devolve os nomes, o mais próximo primeiro
export function vizinhos(codigo, listas, maximo = 8) {
  if (codigo.length !== 13 || codigo[0] === '2') return [];
  const inicio = codigo.slice(0, 8), numero = Number(codigo.slice(0, 12)); // o último é só de controlo
  const perto = new Map();
  for (const lista of listas) {
    for (const c in lista) {
      if (c.length !== 13 || !c.startsWith(inicio) || c === codigo) continue;
      const [nome, marca] = lista[c];
      const id = palavras(nome).join(' '), longe = Math.abs(Number(c.slice(0, 12)) - numero);
      if (id && !(perto.get(id)?.longe <= longe)) perto.set(id, { nome, marca, longe });
    }
  }
  return [...perto.values()].sort((a, b) => a.longe - b.longe).slice(0, maximo);
}

// Pergunta o nome do produto à Open Food Facts (base de dados livre e grátis).
// Só se envia o número do código. Devolve null se não souber ou se não houver rede.
export async function nomeDoProduto(codigo) {
  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${codigo}?product_type=all&fields=product_name,product_name_pt,generic_name,brands,quantity`,
      { signal: AbortSignal.timeout(5000) });
    const { product: p } = await r.json();
    const nome = (p?.product_name_pt || p?.product_name || p?.generic_name || p?.brands || '').trim();
    return nome ? { nome: nome.slice(0, 80), marca: [p.brands?.split(',')[0], p.quantity].filter(Boolean).join(', ').slice(0, 60) } : null;
  } catch { return null; }
}
