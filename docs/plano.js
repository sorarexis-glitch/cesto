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
// O que pode ter cada dia, escolhido nas perguntas
export const PARTES = { sopa: 'Sopas', entrada: 'Entradas', prato: 'Prato principal', sobremesa: 'Sobremesas' };
// Todos os tipos de receita (o tipo de cada uma está em recolha/tipos.txt)
export const TIPOS = {
  sopa: 'Sopa', entrada: 'Entrada ou petisco', prato: 'Prato completo', principal: 'Carne ou peixe, sem acompanhamento',
  acompanhamento: 'Acompanhamento', sobremesa: 'Sobremesa', outro: 'Pão, molhos, bebidas e outros',
};
export const PREFERENCIAS = {
  pessoas: 4, refeicoes: 7, orcamento: 50, loja: 'barato', minutos: 0,
  aparelhos: ['forno', 'microondas'], evitar: [], naoGosto: '', vegan: false, partes: ['sopa', 'prato'],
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
    if (prefs.vegan && !r.vegan) return false;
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
// Um plano é uma lista de lugares preenchidos: { r: receita, parte, dia, hora }
//   parte = sopa, entrada, prato, acompanhamento ou sobremesa;  hora = 0 almoço, 1 jantar
const ORDEM = ['sopa', 'entrada', 'prato', 'acompanhamento', 'sobremesa'];
// Que fatia do orçamento leva cada parte, comparada com um prato
const PESO = { prato: 1, acompanhamento: 0.35, sopa: 0.6, entrada: 0.7, sobremesa: 0.5 };

// Serve para este lugar? Um "principal" é só carne ou peixe: também é prato, mas leva acompanhamento
export const serve = (r, parte) => r.tipo === parte || (parte === 'prato' && r.tipo === 'principal');

// Quantos dias tem o plano e se há almoço e jantar (mais de 7 refeições)
export const formato = (refeicoes) => (refeicoes > 7 ? { dias: Math.ceil(refeicoes / 2), horas: 2 } : { dias: refeicoes, horas: 1 });

// Os lugares a preencher. Sopa, entrada e sobremesa são dia sim, dia não:
// se há sopa na terça, na quarta não há (e calha a entrada ou a sobremesa)
export function lugares(prefs) {
  const { dias, horas } = formato(prefs.refeicoes);
  const tem = (p) => prefs.partes.includes(p);
  const lista = [];
  if (tem('prato')) for (let i = 0; i < prefs.refeicoes; i++) lista.push({ parte: 'prato', dia: Math.floor(i / horas), hora: i % horas });
  const vezes = { sopa: 0, entrada: tem('sopa') ? 1 : 0, sobremesa: tem('sopa') || tem('entrada') ? 1 : 0 }; // 0 = dias pares, 1 = ímpares
  for (const [parte, resto] of Object.entries(vezes)) {
    if (tem(parte)) for (let dia = 0; dia < dias; dia++) if (dia % 2 === resto || dias === 1) lista.push({ parte, dia, hora: 0 });
  }
  return lista;
}

// Põe tudo pela ordem em que se come
export const ordenar = (itens) => [...itens].sort((a, b) => a.dia - b.dia
  || (a.parte === 'sobremesa') - (b.parte === 'sobremesa') || (['sopa', 'entrada'].includes(b.parte)) - (['sopa', 'entrada'].includes(a.parte))
  || a.hora - b.hora || ORDEM.indexOf(a.parte) - ORDEM.indexOf(b.parte));

// O ingrediente que mais se nota, para não haver duas sopas de abóbora na mesma semana
const DISCRETOS = new Set(['cebola', 'alho', 'cenoura', 'leite', 'ovos', 'manteiga', 'natas', 'limão']);
function chave(r) {
  const soma = {};
  for (const [, nome, g] of r.ingredientes) {
    if (nome && !eDespensa(nome) && !DISCRETOS.has(nome) && !(nome === 'batatas' && r.tipo === 'sopa')) soma[nome] = (soma[nome] ?? 0) + g;
  }
  return Object.keys(soma).sort((a, b) => soma[b] - soma[a])[0];
}
// Um acompanhamento que enche: arroz, massa, batatas, feijão…
const ENCHE = /^(arroz|batata|massa|esparguete|feijão$|grão|cuscuz|quinoa|bulgur|lentilhas|puré|farinha de milho|mandioca)/;
const enche = (r) => r.ingredientes.some(([, nome, g]) => nome && ENCHE.test(nome) && g / r.pessoas >= 35);

// Conta que vai crescendo: diz quanto custa juntar mais uma receita, sem refazer tudo
function novaConta(lojas, loja, pessoas, memoria) {
  const gramas = new Map();
  const preco = (nome, g) => {
    const codigo = `${loja}|${nome}|${g}`;
    if (!memoria.has(codigo)) memoria.set(codigo, g ? precoDe(lojas, loja, nome, g) : 0);
    return memoria.get(codigo);
  };
  const conta = {
    total: 0,
    // quanto sobe a conta; o que não tem preço conta como se custasse 6 €/kg, para não parecer grátis
    mais(r) {
      let sobe = 0, sem = 0;
      for (const [nome, g] of somar([r], pessoas)) {
        if (eDespensa(nome)) continue;
        const antes = gramas.get(nome) ?? 0;
        const depois = preco(nome, Math.ceil(antes + g));
        if (depois === null) sem += Math.max(antes ? 0 : 0.5, g * 0.006); else sobe += depois - preco(nome, Math.ceil(antes));
      }
      return { sobe, conta: sobe + sem };
    },
    juntar(r) {
      conta.total += conta.mais(r).sobe;
      for (const [nome, g] of somar([r], pessoas)) gramas.set(nome, (gramas.get(nome) ?? 0) + g);
    },
  };
  return conta;
}

const baralhar = (lista) => {
  const l = [...lista];
  for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
  return l;
};

// Baralha, mas as receitas parecidas com as que a família gosta tendem a ficar à frente.
// De vez em quando põe primeiro as que têm 👍: quantas mais houver, mais vezes
// (até 1 em cada 3 lugares). Assim voltam, mas não são sempre as mesmas.
function baralharComGosto(bolsa, gosto) {
  if (!gosto) return baralhar(bolsa);
  const l = bolsa.map((r) => ({ r, n: Math.random() ** (1 / gosto.peso(r)) })).sort((a, b) => b.n - a.n).map((x) => x.r);
  const amadas = l.filter(gosto.amada);
  if (Math.random() >= Math.min(0.35, amadas.length * 0.05)) return l;
  return [...amadas, ...l.filter((r) => !gosto.amada(r))];
}

// Escolhe uma receita para um lugar. alvo = quanto se pode gastar com ela
function escolher(bolsa, lugar, itens, prefs, conta, alvo) {
  const livres = baralharComGosto(bolsa, prefs.gosto).filter((r) => !itens.some((x) => x.r.link === r.link || x.r.titulo === r.titulo));
  const mesmos = itens.filter((x) => x.parte === lugar.parte);
  const vizinho = (x) => Math.abs((x.dia - lugar.dia) * 2 + x.hora - lugar.hora) <= (formato(prefs.refeicoes).horas === 2 ? 1 : 2);
  // Variedade: nos pratos, nada de frango a seguir a frango, nem mais de 1/3 da semana com a mesma base
  const variado = (r) => {
    if (lugar.parte === 'prato') {
      return !mesmos.some((x) => x.r.base === r.base && vizinho(x))
        && mesmos.filter((x) => x.r.base === r.base).length < Math.max(2, Math.ceil(prefs.refeicoes / 3));
    }
    const k = chave(r);
    if (lugar.parte === 'acompanhamento') return enche(r) && !mesmos.some((x) => vizinho(x) && chave(x.r) === k);
    return !mesmos.some((x) => chave(x.r) === k);
  };
  // Se não houver receitas variadas que cheguem, vale qualquer uma que ainda não esteja no plano
  const variados = livres.filter(variado);
  const opcoes = (variados.length ? variados : livres).slice(0, 14).map((r) => ({ r, custo: conta.mais(r).conta }));
  if (!opcoes.length) return null;
  const dentro = opcoes.filter((o) => o.custo <= alvo);
  return (dentro.length ? dentro[0] : opcoes.reduce((a, b) => (a.custo < b.custo ? a : b))).r;
}

// Nas escolhas automáticas só entram receitas com fotografia, com ingredientes e sem 👎
const automaticas = (receitas, prefs) => {
  const servem = filtrar(receitas, prefs).filter((r) => r.foto && !r.soVideo && !prefs.gosto?.recusada(r));
  return Object.fromEntries(ORDEM.map((p) => [p, servem.filter((r) => serve(r, p))]));
};

function completar(bolsas, prefs, lojas, loja, memoria) {
  const conta = novaConta(lojas, loja, prefs.pessoas, memoria);
  const itens = [];
  const faltam = lugares(prefs);
  // Cada prato pode vir a precisar de acompanhamento: guarda-se um bocadinho para isso
  let peso = faltam.reduce((s, l) => s + PESO[l.parte] + (l.parte === 'prato' ? PESO.acompanhamento / 2 : 0), 0);
  const por = (lugar) => {
    const alvo = Math.max(0, (prefs.orcamento - conta.total) * (PESO[lugar.parte] / Math.max(peso, PESO[lugar.parte])));
    const r = escolher(bolsas[lugar.parte], lugar, itens, prefs, conta, alvo);
    if (r) { conta.juntar(r); itens.push({ ...lugar, r }); }
    return r;
  };
  for (const lugar of faltam) {
    const r = por(lugar);
    if (r?.tipo === 'principal') por({ ...lugar, parte: 'acompanhamento' });
    peso -= PESO[lugar.parte] + (lugar.parte === 'prato' ? PESO.acompanhamento / 2 : 0);
  }
  return { itens, total: conta.total, faltam: faltam.length - itens.filter((x) => x.parte !== 'acompanhamento').length };
}

// Devolve { itens, loja, total, faltam } ou null se não houver receitas que sirvam
export function gerar(receitas, prefs, lojas) {
  const bolsas = automaticas(receitas, prefs);
  const memoria = new Map();
  const ondeIr = prefs.loja === 'barato' ? Object.keys(lojas) : [prefs.loja];
  let melhor = null;
  // Faz várias tentativas e fica com a primeira que cabe no orçamento, ou com a mais barata
  for (let i = 0; i < 12; i++) {
    for (const loja of ondeIr) {
      const r = { loja, ...completar(bolsas, prefs, lojas, loja, memoria) };
      if (!melhor || r.faltam < melhor.faltam || (r.faltam === melhor.faltam && r.total < melhor.total)) melhor = r;
    }
    if (melhor.total <= prefs.orcamento && !melhor.faltam) break;
  }
  if (!melhor?.itens.length) return null;
  // O plano pode ter sido feito a pensar numa loja e ficar mais barato na outra
  return { ...melhor, itens: ordenar(melhor.itens), ...lojaMaisBarata(lojas, melhor.itens.map((x) => x.r), prefs) };
}

const mesmoLugar = (a, b) => a.parte === b.parte && a.dia === b.dia && a.hora === b.hora;

// Escolhe ao acaso uma receita para um lugar (novo ou já ocupado). Devolve a receita ou null
export function sugerir(receitas, itens, lugar, prefs, lojas, loja) {
  const atual = itens.find((x) => mesmoLugar(x, lugar))?.r;
  const outros = itens.filter((x) => !mesmoLugar(x, lugar));
  const conta = novaConta(lojas, loja, prefs.pessoas, new Map());
  outros.forEach((x) => conta.juntar(x.r));
  const bolsa = automaticas(receitas, prefs)[lugar.parte].filter((r) => r.link !== atual?.link);
  // Pode gastar o que sobra do orçamento, mas pelo menos uma fatia normal
  const alvo = Math.max(prefs.orcamento - conta.total, (prefs.orcamento / prefs.refeicoes) * PESO[lugar.parte]);
  return escolher(bolsa, lugar, outros, prefs, conta, alvo);
}

// Tira o que está num lugar. Sem o prato, o acompanhamento dele também sai
export const tirar = (itens, lugar) => itens.filter((x) => !mesmoLugar(x, lugar)
  && !(lugar.parte === 'prato' && x.parte === 'acompanhamento' && x.dia === lugar.dia && x.hora === lugar.hora));

// Põe uma receita num lugar e acerta o acompanhamento: junta-o à carne sozinha, tira-o do prato completo
export function colocar(receitas, itens, lugar, r, prefs, lojas, loja) {
  const { parte, dia, hora } = lugar;
  const acompanhamento = { parte: 'acompanhamento', dia, hora };
  const antigo = itens.find((x) => mesmoLugar(x, acompanhamento));
  let novos = [...tirar(itens, lugar), { parte, dia, hora, r }];
  if (parte === 'prato' && r.tipo === 'principal') {
    const a = antigo?.r ?? sugerir(receitas, novos, acompanhamento, prefs, lojas, loja);
    if (a) novos = [...novos, { ...acompanhamento, r: a }];
  }
  return ordenar(novos);
}

// Em que loja fica melhor? Ganha a que tem mais artigos com preço; empate: a mais barata
export function lojaMaisBarata(lojas, refeicoes, prefs) {
  const nomes = prefs.loja === 'barato' ? Object.keys(lojas) : [prefs.loja];
  return nomes.map((loja) => ({ loja, ...cabaz(lojas, loja, refeicoes, prefs.pessoas) }))
    .sort((a, b) => (a.semPreco.length - b.semPreco.length) * 2 + a.total - b.total)
    .map(({ loja, total, semPreco }) => ({ loja, total, semPreco }))[0];
}
