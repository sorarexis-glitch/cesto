// ============================================================
// ECRÃS "PLANO" E "RECEITAS"
// As escolhas e as contas fazem-se no plano.js; aqui só se desenha.
// ============================================================
import * as dados from './dados-familia.js';
import { $, el, avisoNoEcra, peso } from './ecra.js';
import { LOJAS, euros } from './precos.js';
import { APARELHOS, EVITAR, PARTES, TIPOS, PREFERENCIAS, cabaz, colocar, filtrar, formato, gerar, lojaMaisBarata, ordenar, precoDe, serve, sugerir, tirar } from './plano.js';
import { NOMES, nutricao } from './nutricao.js';
import { aprender } from './gostos.js';
import { escalar, semAcentos } from './ingredientes.js';

const INGLESES = ['BBC Good Food', 'Food From Portugal'];
let receitas = null;
let porLink = new Map();
let lojas = {};

// As receitas só se vão buscar quando se abre o Plano ou as Receitas pela primeira vez
let pedido;
const carregar = () => pedido ??= fetch('dados/receitas.json').then((r) => r.json()).then((lista) => {
  receitas = lista;
  porLink = new Map(lista.map((r) => [r.link, r]));
}).catch(() => { pedido = null; avisoNoEcra('Não consegui abrir as receitas. Tenta com rede.'); });

// ---------- O que está guardado na família ----------
// { prefs, inicio, dias, horas, refeicoes: [{ l: link, p: parte, d: dia, h: 0 almoço ou 1 jantar }] }
const guardado = () => dados.estado.familia?.plano ?? {};
// Os gostos só se voltam a calcular quando alguém vota
let gostoLido = {};
function gosto() {
  const votos = JSON.stringify(guardado().gostos ?? {});
  if (gostoLido.votos !== votos || gostoLido.receitas !== receitas) gostoLido = { votos, receitas, valor: aprender(receitas ?? [], JSON.parse(votos)) };
  return gostoLido.valor;
}
const prefs = () => ({ ...PREFERENCIAS, ...guardado().prefs, gosto: gosto() });
const guardar = (mudanca) => dados.definirPlano({ ...guardado(), ...mudanca });
const nomeLoja = (l) => LOJAS[l] ?? 'Dividir pelos dois';

// Os planos feitos antes da divisão por dias eram só uma lista de links: um prato a seguir ao outro
function itensDoPlano() {
  const lista = guardado().refeicoes ?? [];
  const { horas } = formato(lista.length);
  return lista.map((x, i) => (typeof x === 'string'
    ? { r: porLink.get(x), parte: 'prato', dia: Math.floor(i / horas), hora: i % horas }
    : { r: porLink.get(x.l), parte: x.p, dia: x.d, hora: x.h })).filter((x) => x.r);
}
function tamanhoDoPlano() {
  const g = guardado();
  return g.dias ? { dias: g.dias, horas: g.horas } : formato((g.refeicoes ?? []).length);
}
const guardarItens = (itens, resto) => guardar({
  ...tamanhoDoPlano(), refeicoes: ordenar(itens).map((x) => ({ l: x.r.link, p: x.parte, d: x.dia, h: x.hora })), noCesto: false, ...resto,
});

// "Segunda-feira", a partir do dia em que o plano começou
function nomeDoDia(i) {
  const d = new Date(`${guardado().inicio ?? hoje()}T12:00`);
  d.setDate(d.getDate() + i);
  const nome = d.toLocaleDateString('pt-PT', { weekday: 'long' });
  return nome[0].toUpperCase() + nome.slice(1);
}
const hoje = () => new Date().toLocaleDateString('sv-SE'); // "2026-12-19"
const NOME_PARTE = { sopa: 'Sopa', entrada: 'Entrada', acompanhamento: 'Acompanhamento', sobremesa: 'Sobremesa' };
const nomeParte = ({ parte, hora }, horas) => NOME_PARTE[parte] ?? (horas === 2 ? ['Almoço', 'Jantar'][hora] : 'Prato principal');

const botao = (texto, classe, aoTocar) => el('button', { type: 'button', className: classe, textContent: texto, onclick: aoTocar });
const kcal = (r) => nutricao(r)?.[0];
const descricao = (r) => [r.fonte, r.minutos ? `${r.minutos} min` : null, r.vegan ? 'vegan' : null].filter(Boolean).join(', ');

// Fotografia da receita. As dos sites vêm do próprio site; se falhar, fica só o fundo
function foto(r, classe) {
  const caixa = el('span', { className: classe });
  if (r.foto) {
    const img = el('img', { src: r.foto, alt: '', loading: 'lazy', decoding: 'async', referrerPolicy: 'no-referrer' });
    img.onerror = () => img.remove();
    caixa.append(img);
  }
  return caixa;
}

// "👍 2 👎 1", para as listas
function resumoVotos(r) {
  const { sim, nao } = gosto().de(r);
  return [sim.length ? `👍 ${sim.length}` : null, nao.length ? `👎 ${nao.length}` : null].filter(Boolean).join(' ');
}

// Os botões 👍 e 👎. Na janela da receita têm texto e dizem quem já votou;
// nas listas (pequenos = verdadeiro) são só os dois desenhos
function votos(r, pequenos) {
  const caixa = el('div', { className: pequenos ? 'votos pequenos' : 'votos' });
  const desenhar = () => {
    const { sim, nao } = gosto().de(r);
    const eu = dados.estado.eu || 'Eu';
    const opcao = (texto, lista, voto) => el('button', {
      type: 'button', textContent: pequenos ? texto.slice(0, 2) : texto, ariaLabel: `${texto.slice(3)}: ${r.titulo}`, ariaPressed: String(lista.includes(eu)),
      onclick: () => {
        // Tocar outra vez no mesmo botão tira o voto
        const novo = lista.includes(eu) ? 0 : voto;
        if (!dados.votar(r.link, novo)) { avisoNoEcra('Já não cabem mais votos. Tira alguns antigos.'); return; }
        desenhar();
        caixa.children[voto > 0 ? 0 : 1].focus();
        if (novo < 0 && !pequenos && itensDoPlano().some((x) => x.r.link === r.link)) avisoNoEcra('Está guardado. Para a mudar já esta semana, toca em Trocar no plano.');
      },
    });
    const quem = [sim.length ? `👍 ${sim.join(', ')}` : null, nao.length ? `👎 ${nao.join(', ')}` : null].filter(Boolean).join('   ');
    caixa.replaceChildren(opcao('👍 Gosto', sim, 1), opcao('👎 Não gosto', nao, -1),
      ...(quem && !pequenos ? [el('p', { className: 'pequeno', textContent: quem })] : []));
  };
  desenhar();
  return caixa;
}

// Uma receita numa lista
function linhaReceita(r, titulo, aoAbrir, ...botoes) {
  return el('li', { className: 'refeicao' },
    el('button', { type: 'button', className: 'artigo com-foto', onclick: aoAbrir ?? (() => abrirReceita(r)) },
      foto(r, 'miniatura'),
      titulo ? el('span', { className: 'parte', textContent: titulo }) : null,
      el('span', { className: 'nome', textContent: r.titulo }),
      el('span', { className: 'detalhe', textContent: [resumoVotos(r), descricao(r)].filter(Boolean).join(', ') })),
    ...botoes);
}

// ---------- Plano ----------
export async function desenharPlano(novasLojas) {
  lojas = novasLojas;
  if (!receitas) { $('ecra-plano').replaceChildren(el('p', { className: 'vazio', textContent: 'A abrir as receitas…' })); await carregar(); }
  if (!receitas) return;
  const p = prefs();
  const itens = itensDoPlano();
  if (!itens.length) {
    $('ecra-plano').replaceChildren(
      el('div', { className: 'vazio' },
        el('h2', { textContent: 'O que vamos comer esta semana?' }),
        el('p', { textContent: 'Responde a umas perguntas. A app escolhe as refeições, faz as contas e junta tudo ao cesto.' }),
        botao('Fazer o plano', 'principal', abrirPerguntas)));
    return;
  }
  const lista = itens.map((x) => x.r);
  const { dias, horas } = tamanhoDoPlano();
  const { loja, total, semPreco } = lojaMaisBarata(lojas, lista, p);
  const acima = total - p.orcamento;
  const quantos = Object.entries({ prato: ['prato', 'pratos'], sopa: ['sopa', 'sopas'], entrada: ['entrada', 'entradas'], sobremesa: ['sobremesa', 'sobremesas'] })
    .map(([parte, [um, muitos]]) => [itens.filter((x) => x.parte === parte).length, um, muitos])
    .filter(([n]) => n).map(([n, um, muitos]) => `${n} ${n === 1 ? um : muitos}`).join(', ');
  const soVideo = itens.filter((x) => x.r.soVideo).length;
  $('ecra-plano').replaceChildren(
    el('div', { className: 'conta' },
      el('div', {},
        el('strong', { className: 'preco grande', textContent: euros(total) }),
        el('span', { textContent: ` ${nomeLoja(loja)}` })),
      el('p', { className: acima > 0 ? 'erro' : 'pequeno', textContent: acima > 0
        ? `${euros(acima)} acima do orçamento de ${euros(p.orcamento)}.`
        : `Sobram ${euros(-acima)} do orçamento de ${euros(p.orcamento)}.` }),
      el('p', { className: 'pequeno', textContent: `${quantos}, para ${p.pessoas} ${p.pessoas === 1 ? 'pessoa' : 'pessoas'}. Embalagens inteiras, sem contar sal, azeite e outros básicos.`
        + (semPreco.length ? ` Sem preço: ${semPreco.join(', ')}.` : '')
        + (soVideo ? ` ${soVideo === 1 ? 'Uma receita só tem' : `${soVideo} receitas só têm`} os ingredientes no vídeo e não ${soVideo === 1 ? 'entra' : 'entram'} nas contas.` : '') })),
    ...Array.from({ length: dias }, (_, dia) => desenharDia(dia, horas, itens, p, loja)),
    el('div', { className: 'acoes' },
      botao('Mudar respostas', 'discreto', abrirPerguntas),
      botao(guardado().noCesto ? 'Ver compras' : 'Juntar ao cesto', 'principal', () => abrirCompras(lista, p, loja))));
}

// Um dia do plano: o que se come e botões para juntar o que falta
function desenharDia(dia, horas, itens, p, loja) {
  const doDia = itens.filter((x) => x.dia === dia);
  // Soma do dia por pessoa; só aparece se houver valores para todas as receitas
  const energias = doDia.map((x) => kcal(x.r));
  const soma = doDia.length && energias.every(Boolean) ? energias.reduce((a, b) => a + b, 0) : null;
  const faltam = [
    ...['sopa', 'entrada'].map((parte) => ({ parte, dia, hora: 0 })),
    ...Array.from({ length: horas }, (_, hora) => ({ parte: 'prato', dia, hora })),
    { parte: 'sobremesa', dia, hora: 0 },
  ].filter((l) => !doDia.some((x) => x.parte === l.parte && x.hora === l.hora));
  return el('section', { className: 'dia' },
    el('header', {},
      el('h2', { textContent: nomeDoDia(dia) }),
      soma ? el('span', { className: 'pequeno', textContent: `cerca de ${Math.round(soma / 10) * 10} kcal por pessoa` }) : null),
    el('ul', { className: 'lista' }, ...doDia.map((x) => linhaReceita(x.r, nomeParte(x, horas), null,
      el('button', { type: 'button', className: 'discreto', textContent: 'Trocar', ariaLabel: `Trocar ${x.r.titulo}`, onclick: () => abrirEscolha(x, itens, p, loja) })))),
    el('div', { className: 'mais' }, ...faltam.map((l) =>
      botao(`+ ${nomeParte(l, horas)}`, 'discreto', () => abrirEscolha(l, itens, p, loja)))));
}

// ---------- Escolher a receita de um lugar do plano ----------
const PERGUNTA = { sopa: 'Que sopa?', entrada: 'Que entrada?', prato: 'Que prato?', acompanhamento: 'Que acompanhamento?', sobremesa: 'Que sobremesa?' };
function abrirEscolha(lugar, itens, p, loja, texto = '', mostrar = 20) {
  const janela = $('janela-plano');
  const atual = itens.find((x) => x.parte === lugar.parte && x.dia === lugar.dia && x.hora === lugar.hora)?.r;
  const usar = (r) => { janela.close(); guardarItens(colocar(receitas, itens, lugar, r, p, lojas, loja)); };
  const noPlano = new Set(itens.map((x) => x.r.link));
  // Primeiro as que têm 👍, depois as da família e as dos sites; sem foto quase no fim; com 👎 no fim
  const lugarNaLista = (r) => (p.gosto.recusada(r) ? 9 : p.gosto.amada(r) ? 0 : (r.foto ? 1 : 3) + (r.guardada ? 0 : 1));
  const todas = filtrar(receitas, p).filter((r) => serve(r, lugar.parte) && !noPlano.has(r.link))
    .sort((a, b) => lugarNaLista(a) - lugarNaLista(b));
  const procura = el('input', { type: 'search', placeholder: 'Procurar', ariaLabel: 'Procurar receitas', maxLength: 100, value: texto });
  const conta = el('p', { className: 'pequeno', role: 'status' });
  const listaEl = el('ul', { className: 'lista' });
  const mais = botao('Mostrar mais', '', () => { mostrar += 20; desenhar(); });
  const desenhar = () => {
    const termos = semAcentos(procura.value).split(/[,\s]+/).filter((x) => x.length > 1);
    const achadas = todas.filter((r) => { const t = textoDe(r); return termos.every((x) => t.includes(x)); });
    conta.textContent = `${achadas.length} ${achadas.length === 1 ? 'receita' : 'receitas'} que servem para vocês`;
    listaEl.replaceChildren(...achadas.slice(0, mostrar).map((r) => linhaReceita(r, r.tipo === 'principal' ? 'Leva acompanhamento' : null,
      () => abrirReceita(r, p.pessoas, { voltar: () => abrirEscolha(lugar, itens, p, loja, procura.value, mostrar), usar: () => usar(r) }),
      el('div', { className: 'lado' }, votos(r, true),
        el('button', { type: 'button', className: 'discreto', textContent: 'Escolher', ariaLabel: `Escolher ${r.titulo}`, onclick: () => usar(r) })))));
    mais.hidden = achadas.length <= mostrar;
  };
  procura.oninput = () => { mostrar = 20; desenhar(); };
  desenhar();
  janela.replaceChildren(
    el('h2', { textContent: PERGUNTA[lugar.parte] }),
    el('p', { className: 'pequeno', textContent: `${nomeDoDia(lugar.dia)}${atual ? `. Agora está: ${atual.titulo}` : ''}` }),
    el('div', { className: 'acoes' },
      botao('Aleatória', 'principal', () => {
        // Conta já com os votos dados agora mesmo nesta janela
        const r = sugerir(receitas, itens, lugar, { ...p, gosto: gosto() }, lojas, loja);
        if (r) usar(r); else avisoNoEcra('Não encontrei outra receita que sirva. Alarga as respostas.');
      }),
      atual ? votos(atual, true) : null, // o voto da receita que lá está, ao meio
      atual ? botao('Tirar', 'discreto perigo', () => { janela.close(); guardarItens(tirar(itens, lugar)); }) : null),
    procura, conta, listaEl, mais,
    el('div', { className: 'acoes' }, botao('Cancelar', 'discreto', () => janela.close())));
  if (!janela.open) janela.showModal();
  janela.scrollTop = 0;
}

// ---------- Perguntas iniciais ----------
function abrirPerguntas() {
  const p = prefs();
  const numero = (nome, rotulo, min, max) => el('label', { textContent: rotulo },
    el('input', { name: nome, type: 'number', inputMode: 'numeric', min, max, step: 1, required: true, value: p[nome] }));
  const escolha = (nome, rotulo, opcoes) => {
    const s = el('select', { name: nome }, ...opcoes.map(([v, t]) => el('option', { value: v, textContent: t })));
    s.value = p[nome];
    return el('label', { textContent: rotulo }, s);
  };
  const caixas = (nome, titulo, opcoes) => el('fieldset', {}, el('legend', { textContent: titulo }),
    el('div', { className: 'fichas' }, ...Object.entries(opcoes).map(([v, t]) =>
      el('label', { className: 'ficha' }, el('input', { type: 'checkbox', name: nome, value: v, checked: p[nome].includes(v) }), el('span', { textContent: t })))));
  const form = el('form', { className: 'perguntas' },
    el('h2', { textContent: 'O plano da semana' }),
    el('div', { className: 'duas' }, numero('pessoas', 'Pessoas', 1, 12), numero('refeicoes', 'Refeições', 1, 14)),
    numero('orcamento', 'Orçamento para estas compras (€)', 5, 1000),
    escolha('loja', 'Supermercado', [['barato', 'O mais barato dos dois'], ...Object.entries(LOJAS), ['misto', 'Dividir: cada artigo no mais barato']]),
    escolha('minutos', 'Tempo para cozinhar', [[0, 'Tanto faz'], [30, 'Até 30 minutos'], [60, 'Até 1 hora']]),
    caixas('partes', 'O que querem no plano?', PARTES),
    el('p', { className: 'pequeno', textContent: 'A sopa, a entrada e a sobremesa aparecem dia sim, dia não. Depois podes trocar, tirar ou juntar em cada dia.' }),
    el('fieldset', {}, el('legend', { textContent: 'Comida vegan' }),
      el('label', { className: 'ficha' }, el('input', { type: 'checkbox', name: 'vegan', checked: p.vegan }), el('span', { textContent: 'Quero só comida vegan' }))),
    caixas('aparelhos', 'Além do fogão, o que têm?', APARELHOS),
    caixas('evitar', 'O que não comem?', EVITAR),
    el('label', { textContent: 'Outras coisas de que não gostam' },
      el('input', { name: 'naoGosto', maxLength: 200, value: p.naoGosto, placeholder: 'Ex.: coentros, favas' })),
    el('p', { className: 'pequeno', textContent: 'Se houver alergias, confirma sempre os ingredientes na receita original.' }),
    el('div', { className: 'acoes' },
      botao('Cancelar', 'discreto', () => $('janela-plano').close()),
      el('button', { className: 'principal', textContent: 'Escolher refeições' })));
  form.onsubmit = (e) => {
    e.preventDefault();
    const f = new FormData(form);
    const novas = {
      pessoas: Number(f.get('pessoas')), refeicoes: Number(f.get('refeicoes')), orcamento: Number(f.get('orcamento')),
      loja: f.get('loja'), minutos: Number(f.get('minutos')),
      aparelhos: f.getAll('aparelhos'), evitar: f.getAll('evitar'), naoGosto: f.get('naoGosto').trim(),
      partes: f.getAll('partes'), vegan: f.has('vegan'),
    };
    if (!novas.partes.length) { avisoNoEcra('Escolhe pelo menos uma coisa para o plano: sopas, entradas, pratos ou sobremesas.'); return; }
    const resultado = gerar(receitas, { ...novas, gosto: gosto() }, lojas);
    if (!resultado) { avisoNoEcra('Nenhuma receita serve para estas respostas. Tira alguma restrição.'); return; }
    $('janela-plano').close();
    guardarItens(resultado.itens, { prefs: novas, inicio: hoje(), ...formato(novas.refeicoes) });
    if (resultado.faltam) avisoNoEcra(`Não há receitas diferentes que cheguem: ${resultado.faltam === 1 ? 'ficou 1 lugar vazio' : `ficaram ${resultado.faltam} lugares vazios`}. Podes juntar à mão.`);
  };
  $('janela-plano').replaceChildren(form);
  if (!$('janela-plano').open) $('janela-plano').showModal();
  $('janela-plano').scrollTop = 0;
}

// ---------- Compras do plano: tirar o que já há em casa e juntar o resto ao cesto ----------
// umaReceita = verdadeiro quando as compras são só de uma receita, fora do plano
function abrirCompras(lista, p, loja, umaReceita) {
  const { compras, despensa } = cabaz(lojas, loja, lista, p.pessoas);
  const caixa = ({ nome, gramas, preco }, marcado) => el('li', {},
    el('label', { className: 'compra' },
      el('input', { type: 'checkbox', value: nome, checked: marcado }),
      el('span', { className: 'nome', textContent: nome }),
      el('span', { className: 'detalhe', textContent: peso(gramas) }),
      preco != null ? el('span', { className: 'preco', textContent: euros(preco) }) : null));
  const quantidades = new Map([...compras, ...despensa].map((c) => [c.nome, c.gramas]));
  const precos = new Map(compras.map((c) => [c.nome, c.preco]));
  const soma = el('p', { className: 'conta-compras' });
  const form = el('form', { className: 'perguntas' },
    el('h2', { textContent: umaReceita ? `Compras: ${lista[0].titulo}` : 'Compras do plano' }),
    umaReceita ? el('p', { className: 'pequeno', textContent: `Para ${p.pessoas} ${p.pessoas === 1 ? 'pessoa' : 'pessoas'}. Preços: ${nomeLoja(loja)}.` }) : null,
    el('p', { textContent: 'Tira o visto ao que já tens em casa.' }),
    soma,
    el('ul', { className: 'lista' }, ...compras.sort((a, b) => a.nome.localeCompare(b.nome, 'pt')).map((c) => caixa(c, true))),
    despensa.length ? el('h3', { textContent: 'Da despensa: marca o que falta' }) : null,
    el('ul', { className: 'lista' }, ...despensa.map((c) => caixa(c, false))),
    el('div', { className: 'acoes' },
      botao('Cancelar', 'discreto', () => $('janela-plano').close()),
      el('button', { className: 'principal', textContent: 'Juntar ao cesto' })));
  // O total muda conforme os vistos
  const somar = () => {
    const nomes = [...form.querySelectorAll('input:checked')].map((x) => x.value);
    const total = nomes.reduce((s, n) => s + (precos.get(n) ?? 0), 0);
    const sem = nomes.filter((n) => precos.get(n) == null).length; // o total não os inclui: avisar
    soma.replaceChildren('Total a comprar: ', el('strong', { className: 'preco', textContent: euros(total) }), sem ? ` (${sem} sem preço)` : '');
  };
  form.onchange = somar;
  somar();
  form.onsubmit = (e) => {
    e.preventDefault();
    if (!umaReceita && guardado().noCesto && !confirm('Estas compras já foram juntas ao cesto. Juntar outra vez?')) return;
    const nomes = [...form.querySelectorAll('input:checked')].map((x) => x.value);
    for (const nome of nomes) {
      // Já está na lista? Soma a quantidade em vez de repetir a linha
      const igual = dados.estado.itens.find((i) => !i.riscado && i.nome.toLowerCase() === nome.toLowerCase());
      if (!igual) dados.adicionar(nome, { gramas: quantidades.get(nome) });
      else if (igual.gramas) dados.alterar(igual.id, { gramas: Number(igual.gramas) + quantidades.get(nome) });
    }
    if (!umaReceita) guardar({ noCesto: true });
    $('janela-plano').close();
    avisoNoEcra(`${nomes.length} artigos no cesto.`);
  };
  $('janela-plano').replaceChildren(form);
  if (!$('janela-plano').open) $('janela-plano').showModal();
  $('janela-plano').scrollTop = 0;
}

// ---------- Uma receita: ingredientes, preço e link para o site ----------
// escolha = { voltar, usar } quando se veio da lista para escolher uma refeição
function abrirReceita(r, pessoas = prefs().pessoas, escolha = null) {
  const p = { ...prefs(), pessoas };
  const { loja, total } = lojaMaisBarata(lojas, [r], p);
  const mudar = (n) => { const y = $('janela-plano').scrollTop; abrirReceita(r, n, escolha); $('janela-plano').scrollTop = y; };
  const ver = el('a', { className: 'ligacao', href: r.link, target: '_blank', rel: 'noopener noreferrer', textContent: r.guardada ? `Ver no ${r.fonte}` : `Ver como se faz em ${r.fonte}` });
  const noPlano = itensDoPlano().some((x) => x.r.link === r.link);
  const janela = $('janela-plano');
  const fechar = escolha ? botao('Voltar', 'discreto', escolha.voltar) : botao('Fechar', 'discreto', () => janela.close());
  const botaoPlano = escolha ? botao('Escolher esta', 'principal', escolha.usar) : noPlano
    ? botao('Tirar do plano', '', () => { guardarItens(itensDoPlano().filter((x) => x.r.link !== r.link)); janela.close(); })
    : botao('Pôr no plano', '', () => { if (porNoPlano(r, p, loja)) janela.close(); });
  // Guardada sem ingredientes escritos: mostra-se a foto e o link, sem inventar nada
  if (r.soVideo) {
    janela.replaceChildren(
      el('h2', { textContent: r.titulo }),
      foto(r, r.guardada ? 'foto-grande ao-alto' : 'foto-grande'),
      el('p', { textContent: `Os ingredientes desta receita só aparecem no ${r.fonte}. Por isso não dá para fazer contas nem lista de compras.` }),
      votos(r), ver, el('div', { className: 'acoes' }, fechar, botaoPlano));
    if (!janela.open) janela.showModal();
    janela.scrollTop = 0;
    return;
  }
  janela.replaceChildren(
    el('h2', { textContent: r.titulo }),
    el('p', { className: 'pequeno', textContent: [TIPOS[r.tipo], descricao(r), `receita para ${r.pessoas}${r.certo ? '' : ' (estimativa)'}`, ...r.aparelhos.map((a) => APARELHOS[a].toLowerCase())].join(', ') }),
    foto(r, r.guardada ? 'foto-grande ao-alto' : 'foto-grande'),
    votos(r),
    el('div', { className: 'quantidade' },
      el('button', { type: 'button', textContent: '−', ariaLabel: 'Menos uma pessoa', disabled: pessoas <= 1, onclick: () => mudar(pessoas - 1) }),
      el('strong', { textContent: `${pessoas} ${pessoas === 1 ? 'pessoa' : 'pessoas'}` }),
      el('button', { type: 'button', textContent: '+', ariaLabel: 'Mais uma pessoa', disabled: pessoas >= 50, onclick: () => mudar(pessoas + 1) })),
    el('p', {}, el('strong', { className: 'preco', textContent: euros(total) }), ` de compras (${nomeLoja(loja)}, embalagens inteiras)`),
    botao('Fazer lista de compras', 'principal', () => abrirCompras([r], p, loja, true)),
    el('ul', { className: 'ingredientes' }, ...r.ingredientes.map(([linha, nome]) =>
      // Nas receitas inglesas, o nome em português vem à frente
      el('li', {}, (r.ingles || INGLESES.includes(r.fonte)) && nome ? el('strong', { textContent: `${nome}: ` }) : null, escalar(linha, pessoas / r.pessoas)))),
    tabela(r),
    ver,
    el('div', { className: 'acoes' },
      fechar,
      botaoPlano));
  if (!janela.open) janela.showModal();
  janela.scrollTop = 0;
}

// Tabela nutricional de uma dose
function tabela(r) {
  const n = nutricao(r);
  if (!n) return el('p', { className: 'pequeno', textContent: 'Tabela nutricional: não há dados que cheguem nesta receita.' });
  return el('div', {},
    el('table', {}, el('caption', { textContent: 'Tabela nutricional, por pessoa' }),
      el('tbody', {}, ...NOMES.map((nome, i) => el('tr', {}, el('th', { scope: 'row', textContent: nome }),
        el('td', { textContent: i ? `${Math.round(n[i])} g` : `${Math.round(n[0] / 5) * 5} kcal` }))))),
    el('p', { className: 'pequeno', textContent: `Estimativa feita a partir dos ingredientes${r.certo ? '' : ', a contar que a receita dá para ' + r.pessoas + ' pessoas'}. Não inclui o sal nem substitui o conselho de um nutricionista.` }));
}

// Põe a receita no primeiro dia em que esse lugar está livre
function porNoPlano(r, p, loja) {
  const itens = itensDoPlano();
  const parte = r.tipo === 'principal' ? 'prato' : r.tipo === 'outro' ? 'entrada' : r.tipo;
  let { dias, horas } = tamanhoDoPlano();
  if (!itens.length) { dias = 1; horas = 1; }
  const livre = (dia, hora) => !itens.some((x) => x.parte === parte && x.dia === dia && x.hora === hora);
  let lugar = null;
  // Sopa, entrada e sobremesa: primeiro um dia em que não haja na véspera nem no dia seguinte
  if (!['prato', 'acompanhamento'].includes(parte)) {
    for (let dia = 0; dia < dias && !lugar; dia++) if ([dia - 1, dia, dia + 1].every((d) => livre(d, 0))) lugar = { parte, dia, hora: 0 };
  }
  // Se estiver tudo ocupado, acrescenta um dia, até sete
  for (let dia = 0; dia <= Math.min(dias, 6) && !lugar; dia++) {
    for (let hora = 0; hora < (['prato', 'acompanhamento'].includes(parte) ? horas : 1) && !lugar; hora++) if (livre(dia, hora)) lugar = { parte, dia, hora };
  }
  if (!lugar) { avisoNoEcra('O plano já está cheio. Troca ou tira uma receita primeiro.'); return false; }
  const inicio = itens.length ? guardado().inicio ?? hoje() : hoje();
  guardarItens(colocar(receitas, itens, lugar, r, p, lojas, loja), { inicio, dias: Math.max(dias, lugar.dia + 1), horas });
  avisoNoEcra(`Ficou no plano: ${nomeDoDia(lugar.dia).toLowerCase()}.`);
  return true;
}

// ---------- Procurar receitas ----------
// Título e ingredientes juntos, sem acentos, para procurar depressa (guarda-se para não repetir)
const textos = new Map();
function textoDe(r) {
  if (!textos.has(r)) textos.set(r, `${semAcentos(r.titulo)} ${semAcentos(r.ingredientes.flatMap(([l, n]) => [l, n ?? '']).join(' '))}`);
  return textos.get(r);
}
$('tipo-receitas').append(el('option', { value: '', textContent: 'Todos' }), ...Object.entries(TIPOS).map(([v, t]) => el('option', { value: v, textContent: t })));
let quantasMostrar = 30;
export async function desenharReceitas(novasLojas) {
  lojas = novasLojas;
  await carregar();
  if (!receitas) return;
  const termos = semAcentos($('texto-receitas').value).split(/[,\s]+/).filter((x) => x.length > 1);
  const base = ($('so-servem').checked ? filtrar(receitas, prefs()) : receitas)
    .filter((r) => (!$('so-amadas').checked || gosto().amada(r)) && (r.guardada || !$('so-guardadas').checked) && (r.vegan || !$('so-vegan').checked) && (!$('tipo-receitas').value || r.tipo === $('tipo-receitas').value));
  // Cada palavra tem de aparecer no título ou nos ingredientes; título primeiro
  const achadas = base.map((r) => {
    const titulo = semAcentos(r.titulo);
    const tudo = textoDe(r);
    return { r, n: termos.every((t) => titulo.includes(t)) ? 2 : termos.every((t) => tudo.includes(t)) ? 1 : 0 };
  }).filter((x) => x.n).sort((a, b) => b.n - a.n || Boolean(b.r.foto) - Boolean(a.r.foto)) // as que não têm foto ficam para o fim
    .map((x) => x.r);
  $('conta-receitas').textContent = `${achadas.length} ${achadas.length === 1 ? 'receita' : 'receitas'}`;
  $('lista-receitas').replaceChildren(...achadas.slice(0, quantasMostrar).map((r) => {
    const preco = r.soVideo ? 0 : custoPorPessoa(r);
    return linhaReceita(r, null, null, preco ? el('span', { className: 'preco', title: 'Por pessoa', textContent: `${euros(preco)}/pes.` }) : null);
  }));
  $('mais-receitas').hidden = achadas.length <= quantasMostrar;
}
// Na pesquisa mostra-se só o valor do que se gasta (200 g de massa, não o pacote inteiro)
function custoPorPessoa(r) {
  const { compras } = cabaz(lojas, 'misto', [r], r.pessoas);
  let soma = 0;
  for (const c of compras) {
    // Preço de muitas embalagens a dividir pela quantidade = preço por grama
    const muito = precoDe(lojas, 'misto', c.nome, 10000);
    if (muito !== null && c.preco !== null) soma += Math.min(c.preco, (muito / 10000) * c.gramas);
  }
  return soma / r.pessoas;
}
$('texto-receitas').oninput = () => { quantasMostrar = 30; desenharReceitas(lojas); };
for (const id of ['tipo-receitas', 'so-vegan', 'so-servem', 'so-guardadas', 'so-amadas']) $(id).onchange = () => { quantasMostrar = 30; desenharReceitas(lojas); };
$('mais-receitas').onclick = () => { quantasMostrar += 30; desenharReceitas(lojas); };
