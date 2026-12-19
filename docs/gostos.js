// ============================================================
// GOSTOS DA FAMÍLIA
// Cada pessoa pode dar 👍 ou 👎 a uma receita. O plano usa os votos assim:
//   - com 👎, a receita deixa de ser escolhida sozinha
//     (a não ser que haja mais 👍 do que 👎);
//   - as que têm 👍 voltam mais vezes, mas não todas as semanas;
//   - aprende com os ingredientes: se várias receitas com grão
//     tiverem 👍, as outras com grão também aparecem mais.
//
// Os votos guardam-se junto do plano, assim:
//   { Ana: { s: 'codigo codigo', n: 'codigo' } }    s = sim, n = não
// ============================================================
import { porNome } from './ingredientes.js';

// Espaço para os votos na base de dados: chega para mais de 1500
const MAXIMO = 13000;

// Código curto de uma receita, feito a partir do link (o link inteiro ocupava muito)
const codigos = new Map();
export function codigoDe(link) {
  if (!codigos.has(link)) {
    let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < link.length; i++) {
      a = Math.imul(a ^ link.charCodeAt(i), 2654435761);
      b = Math.imul(b ^ link.charCodeAt(i), 1597334677);
    }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    codigos.set(link, (4294967296 * (2097151 & b) + (a >>> 0)).toString(36).padStart(7, '0').slice(-7));
  }
  return codigos.get(link);
}

const separar = (texto) => (texto ? texto.split(' ') : []);

// Devolve os votos com mais este. voto = 1 (gosto), -1 (não gosto) ou 0 (tirar o voto)
export function juntarVoto(gostos, pessoa, codigo, voto) {
  const meus = gostos?.[pessoa] ?? {};
  const sem = (texto) => separar(texto).filter((c) => c !== codigo);
  const s = sem(meus.s), n = sem(meus.n);
  if (voto > 0) s.push(codigo);
  if (voto < 0) n.push(codigo);
  return { ...gostos, [pessoa]: { s: s.join(' '), n: n.join(' ') } };
}
export const cabem = (gostos) => JSON.stringify(gostos).length <= MAXIMO;

// Ingredientes que estão em quase tudo não dizem nada sobre os gostos
const EM_TUDO = new Set(['cebola', 'alho', 'água']);
const importantes = (r) => new Set(r.ingredientes.map(([, nome]) => nome)
  .filter((nome) => nome && !EM_TUDO.has(nome) && !porNome.get(nome)?.marcas.includes('despensa')));

// Lê os votos todos e responde a perguntas sobre cada receita
export function aprender(receitas, gostos) {
  const votos = new Map(); // código -> { sim: [nomes], nao: [nomes] }
  for (const [pessoa, { s, n }] of Object.entries(gostos ?? {})) {
    for (const [lista, qual] of [[s, 'sim'], [n, 'nao']]) {
      for (const c of separar(lista)) {
        if (!votos.has(c)) votos.set(c, { sim: [], nao: [] });
        votos.get(c)[qual].push(pessoa);
      }
    }
  }
  const de = (r) => votos.get(codigoDe(r.link)) ?? { sim: [], nao: [] };
  // Cada ingrediente fica com a soma dos votos das receitas em que entra
  const soma = new Map();
  if (votos.size) {
    for (const r of receitas) {
      const { sim, nao } = de(r);
      if (!sim.length && !nao.length) continue;
      for (const nome of importantes(r)) {
        const x = soma.get(nome) ?? { pontos: 0, receitas: 0 };
        x.pontos += Math.sign(sim.length - nao.length);
        x.receitas++;
        soma.set(nome, x);
      }
    }
  }
  return {
    de,
    amada: (r) => { const { sim, nao } = de(r); return sim.length > nao.length; },
    recusada: (r) => { const { sim, nao } = de(r); return nao.length > 0 && nao.length >= sim.length; },
    // Quantas vezes mais (ou menos) provável é sair esta receita, pelos ingredientes.
    // Um voto só não chega para tirar conclusões: são precisas pelo menos duas receitas.
    peso(r) {
      let total = 0;
      for (const nome of importantes(r)) {
        const x = soma.get(nome);
        if (x?.receitas >= 2) total += x.pontos / (x.receitas + 2);
      }
      return Math.exp(Math.max(-1.5, Math.min(1.5, total)));
    },
  };
}
