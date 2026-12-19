// ============================================================
// PLANO SEMANAL
// Escolhe as refeições da semana conforme as respostas da família
// (pessoas, orçamento, aparelhos, o que não comem) e faz as contas.
//
// As contas são ao que se paga MESMO na caixa: se a receita pede
// 200 g de massa, conta o pacote inteiro. Mas se duas receitas usam
// massa, o pacote só conta uma vez. É assim que o plano poupa.
// ============================================================
import { porNome, semAcentos, INGREDIENTES } from './ingredientes.js';
import { melhorPara, quantas } from './precos.js';

export const APARELHOS = { forno: 'Forno', airfryer: 'Airfryer', robot: 'Robô de cozinha', microondas: 'Micro-ondas' };
export const EVITAR = {
  carne: 'Carne', porco: 'Porco', peixe: 'Peixe', marisco: 'Marisco', ovo: 'Ovos',
  leite: 'Leite e queijo', gluten: 'Glúten', frutos: 'Frutos secos',
};
export const PREFERENCIAS = {
  pessoas: 4, refeicoes: 7, orcamento: 50, loja: 'barato', minutos: 0,
  aparelhos: ['forno', 'microondas'], evitar: [], naoGosto: '',
};

const eDespensa = (nome) => porNome.get(nome)?.marcas.includes('despensa');

// ---------- Que receitas servem para esta família? ----------
export function filtrar(receitas, prefs) {
  // "coentros, favas" -> procura estas palavras nas linhas da receita e nos nomes em português
  const recusados = prefs.naoGosto.split(/[,;\n]+/).map((x) => semAcentos(x).trim().replace(/s$/, '')).filter((x) => x.length > 2);
  // "coentros" também tem de apanhar "coriander" nas receitas inglesas
  const nomesRecusados = new Set(INGREDIENTES.filter((i) => recusados.some((x) => semAcentos(i.nome).includes(x))).map((i) => i.nome));
  return receitas.filter((r) => {
    // Só em vídeo: não se sabe o que leva, por isso não se mostra a quem evita alguma coisa
    if (r.soVideo && (prefs.evitar.length || recusados.length)) return false;
    if (r.aparelhos.some((a) => !prefs.aparelhos.includes(a))) return false;
    if (prefs.minutos && (!r.minutos || r.minutos > prefs.minutos)) return false;
    if (prefs.evitar.some((m) => r.marcas.includes(m))) return false;
    if (!recusados.length) return true;
    if (r.ingredientes.some(([, nome]) => nomesRecusados.has(nome))) return false;
    const texto = semAcentos([r.titulo, ...r.ingredientes.map(([linha]) => linha)].join(' | '));
    return !recusados.some((x) => texto.includes(x));
  });
}

// ---------- Contas ----------
// Junta os ingredientes de várias receitas: { cebola: 520, arroz: 300 }
export function somar(receitas, pessoas) {
  const gramas = new Map();
  for (const r of receitas) {
    for (const [, nome, g] of r.ingredientes) {
      if (nome && nome !== 'água') gramas.set(nome, (gramas.get(nome) ?? 0) + (g * pessoas) / r.pessoas);
    }
  }
  return gramas;
}

// Preço de uma quantidade de um ingrediente. loja = 'continente', 'pingodoce' ou 'misto'
export function precoDe(lojas, loja, nome, gramas) {
  const opcoes = (loja === 'misto' ? Object.values(lojas) : [lojas[loja]]).filter(Boolean)
    .map((l) => melhorPara(l, nome, gramas)).filter(Boolean)
    .map((p) => p.preco * quantas(p, gramas));
  return opcoes.length ? Math.min(...opcoes) : null;
}

// Total do cabaz. Os básicos da despensa (sal, azeite…) não contam.
export function cabaz(lojas, loja, receitas, pessoas) {
  const r = { total: 0, semPreco: [], compras: [], despensa: [] };
  for (const [nome, g] of somar(receitas, pessoas)) {
    const gramas = Math.ceil(g);
    if (eDespensa(nome)) { r.despensa.push({ nome, gramas }); continue; }
    const preco = precoDe(lojas, loja, nome, gramas);
    r.compras.push({ nome, gramas, preco });
    if (preco === null) r.semPreco.push(nome); else r.total += preco;
  }
  return r;
}

// ---------- Escolher as refeições ----------
const aoAcaso = (lista) => lista[Math.floor(Math.random() * lista.length)];

// Uma semana variada: no máximo 1/3 das refeições com a mesma base (frango, peixe…)
function cabe(receita, outras, quantasRefeicoes) {
  if (outras.some((o) => o.link === receita.link || o.titulo === receita.titulo)) return false;
  const iguais = outras.filter((o) => o.base === receita.base).length;
  if (receita.base === 'sopa') return iguais < Math.ceil(quantasRefeicoes / 7); // uma sopa por semana chega
  return iguais < Math.max(2, Math.ceil(quantasRefeicoes / 3));
}

// Completa um plano: as refeições fixas ficam, as que faltam são escolhidas
function completar(candidatas, fixas, prefs, lojas, loja) {
  const plano = [...fixas];
  let gasto = cabaz(lojas, loja, plano, prefs.pessoas).total;
  while (plano.length < prefs.refeicoes) {
    const alvo = Math.max(0, (prefs.orcamento - gasto) / (prefs.refeicoes - plano.length));
    // Olha para algumas receitas ao acaso (para haver surpresa) e vê quanto cada uma soma à conta
    const opcoes = [];
    for (let i = 0; i < 80 && opcoes.length < 14; i++) {
      const r = aoAcaso(candidatas);
      if (!cabe(r, plano, prefs.refeicoes) || opcoes.some((o) => o.r === r)) continue;
      const c = cabaz(lojas, loja, [...plano, r], prefs.pessoas);
      opcoes.push({ r, mais: c.total - gasto + c.semPreco.length * 0.5, total: c.total });
    }
    if (!opcoes.length) break; // não há receitas diferentes que cheguem
    const dentro = opcoes.filter((o) => o.mais <= alvo);
    const escolhida = dentro.length ? aoAcaso(dentro) : opcoes.reduce((a, b) => (a.mais < b.mais ? a : b));
    plano.push(escolhida.r);
    gasto = escolhida.total;
  }
  return { plano, total: gasto };
}

// Devolve { refeicoes, loja, total } ou null se não houver receitas que sirvam
export function gerar(receitas, prefs, lojas) {
  const candidatas = filtrar(receitas, prefs);
  if (!candidatas.length) return null;
  const ondeIr = prefs.loja === 'barato' ? Object.keys(lojas) : [prefs.loja];
  let melhor = null;
  // Faz várias tentativas e fica com a primeira que cabe no orçamento, ou com a mais barata
  for (let i = 0; i < 12; i++) {
    for (const loja of ondeIr) {
      const { plano, total } = completar(candidatas, [], prefs, lojas, loja);
      const r = { refeicoes: plano, loja, total };
      if (!melhor || plano.length > melhor.refeicoes.length
        || (plano.length === melhor.refeicoes.length && total < melhor.total)) melhor = r;
    }
    if (melhor.total <= prefs.orcamento && melhor.refeicoes.length >= prefs.refeicoes) break;
  }
  // O plano pode ter sido feito a pensar numa loja e ficar mais barato na outra
  return { ...melhor, ...lojaMaisBarata(lojas, melhor.refeicoes, prefs) };
}

// Troca uma refeição por outra, sem mexer no resto
export function trocar(receitas, refeicoes, i, prefs, lojas, loja) {
  const outras = refeicoes.filter((_, n) => n !== i);
  const candidatas = filtrar(receitas, prefs).filter((r) => r.link !== refeicoes[i].link);
  if (!candidatas.length) return null;
  const { plano } = completar(candidatas, outras, { ...prefs, refeicoes: refeicoes.length }, lojas, loja);
  return plano.length === refeicoes.length ? plano.at(-1) : null;
}

// Em que loja fica melhor? Ganha a que tem mais artigos com preço; empate: a mais barata
export function lojaMaisBarata(lojas, refeicoes, prefs) {
  const nomes = prefs.loja === 'barato' ? Object.keys(lojas) : [prefs.loja];
  return nomes.map((loja) => ({ loja, ...cabaz(lojas, loja, refeicoes, prefs.pessoas) }))
    .sort((a, b) => (a.semPreco.length - b.semPreco.length) * 2 + a.total - b.total)
    .map(({ loja, total, semPreco }) => ({ loja, total, semPreco }))[0];
}
