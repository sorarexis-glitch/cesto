// ============================================================
// ECRÃS "PLANO" E "RECEITAS"
// As escolhas e as contas fazem-se no plano.js; aqui só se desenha.
// ============================================================
import * as dados from './dados-familia.js';
import { $, el, avisoNoEcra, peso } from './ecra.js';
import { LOJAS, euros } from './precos.js';
import { APARELHOS, EVITAR, PREFERENCIAS, cabaz, filtrar, gerar, trocar, lojaMaisBarata, precoDe } from './plano.js';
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

// ---------- O que está guardado na família: { prefs, refeicoes: [link], inicio } ----------
const guardado = () => dados.estado.familia?.plano ?? {};
const prefs = () => ({ ...PREFERENCIAS, ...guardado().prefs });
const refeicoesDoPlano = () => (guardado().refeicoes ?? []).map((l) => porLink.get(l)).filter(Boolean);
const guardar = (mudanca) => dados.definirPlano({ ...guardado(), ...mudanca });
const nomeLoja = (l) => LOJAS[l] ?? 'Dividir pelos dois';

// "segunda-feira" a partir do dia em que o plano começou. Mais de 7 refeições: almoço e jantar
function dia(i, quantas) {
  const d = new Date(`${guardado().inicio}T12:00`);
  d.setDate(d.getDate() + (quantas > 7 ? Math.floor(i / 2) : i));
  const nome = d.toLocaleDateString('pt-PT', { weekday: 'long' });
  return nome[0].toUpperCase() + nome.slice(1) + (quantas > 7 ? (i % 2 ? ', jantar' : ', almoço') : '');
}
const hoje = () => new Date().toLocaleDateString('sv-SE'); // "2026-12-19"

const botao = (texto, classe, aoTocar) => el('button', { type: 'button', className: classe, textContent: texto, onclick: aoTocar });
const descricao = (r) => [r.fonte, r.minutos ? `${r.minutos} min` : null].filter(Boolean).join(', ');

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

// Uma receita numa lista
function linhaReceita(r, titulo, ...botoes) {
  return el('li', { className: 'refeicao' },
    el('button', { type: 'button', className: 'artigo com-foto', onclick: () => abrirReceita(r) },
      foto(r, 'miniatura'),
      titulo ? el('span', { className: 'detalhe', textContent: titulo }) : null,
      el('span', { className: 'nome', textContent: r.titulo }),
      el('span', { className: 'detalhe', textContent: descricao(r) })),
    ...botoes);
}

// ---------- Plano ----------
export async function desenharPlano(novasLojas) {
  lojas = novasLojas;
  if (!receitas) { $('ecra-plano').replaceChildren(el('p', { className: 'vazio', textContent: 'A abrir as receitas…' })); await carregar(); }
  if (!receitas) return;
  const p = prefs();
  const lista = refeicoesDoPlano();
  if (!lista.length) {
    $('ecra-plano').replaceChildren(
      el('div', { className: 'vazio' },
        el('h2', { textContent: 'O que vamos comer esta semana?' }),
        el('p', { textContent: 'Responde a umas perguntas. A app escolhe as refeições, faz as contas e junta tudo ao cesto.' }),
        botao('Fazer o plano', 'principal', abrirPerguntas)));
    return;
  }
  const { loja, total, semPreco } = lojaMaisBarata(lojas, lista, p);
  const acima = total - p.orcamento;
  $('ecra-plano').replaceChildren(
    el('div', { className: 'conta' },
      el('div', {},
        el('strong', { className: 'preco grande', textContent: euros(total) }),
        el('span', { textContent: ` ${nomeLoja(loja)}` })),
      el('p', { className: acima > 0 ? 'erro' : 'pequeno', textContent: acima > 0
        ? `${euros(acima)} acima do orçamento de ${euros(p.orcamento)}.`
        : `Sobram ${euros(-acima)} do orçamento de ${euros(p.orcamento)}.` }),
      el('p', { className: 'pequeno', textContent: `${lista.length} refeições para ${p.pessoas} ${p.pessoas === 1 ? 'pessoa' : 'pessoas'}. Embalagens inteiras, sem contar sal, azeite e outros básicos.`
        + (semPreco.length ? ` Sem preço: ${semPreco.join(', ')}.` : '') })),
    el('ul', { className: 'lista' }, ...lista.map((r, i) => linhaReceita(r, dia(i, lista.length),
      el('button', { type: 'button', className: 'discreto', textContent: 'Trocar', ariaLabel: `Trocar ${r.titulo}`, onclick: () => {
        const nova = trocar(receitas, lista, i, p, lojas, loja);
        if (!nova) { avisoNoEcra('Não encontrei outra receita que sirva. Alarga as respostas.'); return; }
        guardar({ refeicoes: lista.map((x, n) => (n === i ? nova : x).link), noCesto: false });
      } })))),
    el('div', { className: 'acoes' },
      botao('Mudar respostas', 'discreto', abrirPerguntas),
      botao(guardado().noCesto ? 'Ver compras' : 'Juntar ao cesto', 'principal', () => abrirCompras(lista, p, loja))));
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
    };
    const resultado = gerar(receitas.filter((r) => r.refeicao && r.foto), novas, lojas);
    if (!resultado) { avisoNoEcra('Nenhuma receita serve para estas respostas. Tira alguma restrição.'); return; }
    $('janela-plano').close();
    guardar({ prefs: novas, refeicoes: resultado.refeicoes.map((r) => r.link), inicio: hoje(), noCesto: false });
    if (resultado.refeicoes.length < novas.refeicoes) avisoNoEcra(`Só encontrei ${resultado.refeicoes.length} refeições diferentes com estas respostas.`);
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
function abrirReceita(r, pessoas = prefs().pessoas) {
  const p = { ...prefs(), pessoas };
  const { loja, total } = lojaMaisBarata(lojas, [r], p);
  const mudar = (n) => { const y = $('janela-plano').scrollTop; abrirReceita(r, n); $('janela-plano').scrollTop = y; };
  const ver = el('a', { className: 'ligacao', href: r.link, target: '_blank', rel: 'noopener noreferrer', textContent: r.guardada ? `Ver no ${r.fonte}` : `Ver como se faz em ${r.fonte}` });
  const noPlano = guardado().refeicoes?.includes(r.link);
  const janela = $('janela-plano');
  // Guardada sem ingredientes escritos: mostra-se a foto e o link, sem inventar nada
  if (r.soVideo) {
    janela.replaceChildren(
      el('h2', { textContent: r.titulo }),
      foto(r, r.guardada ? 'foto-grande ao-alto' : 'foto-grande'),
      el('p', { textContent: `Os ingredientes desta receita só aparecem no ${r.fonte}. Por isso não dá para fazer contas nem lista de compras.` }),
      ver, el('div', { className: 'acoes' }, botao('Fechar', 'discreto', () => janela.close())));
    if (!janela.open) janela.showModal();
    janela.scrollTop = 0;
    return;
  }
  janela.replaceChildren(
    el('h2', { textContent: r.titulo }),
    el('p', { className: 'pequeno', textContent: [descricao(r), `receita para ${r.pessoas}${r.certo ? '' : ' (estimativa)'}`, ...r.aparelhos.map((a) => APARELHOS[a].toLowerCase())].join(', ') }),
    foto(r, r.guardada ? 'foto-grande ao-alto' : 'foto-grande'),
    el('div', { className: 'quantidade' },
      el('button', { type: 'button', textContent: '−', ariaLabel: 'Menos uma pessoa', disabled: pessoas <= 1, onclick: () => mudar(pessoas - 1) }),
      el('strong', { textContent: `${pessoas} ${pessoas === 1 ? 'pessoa' : 'pessoas'}` }),
      el('button', { type: 'button', textContent: '+', ariaLabel: 'Mais uma pessoa', disabled: pessoas >= 50, onclick: () => mudar(pessoas + 1) })),
    el('p', {}, el('strong', { className: 'preco', textContent: euros(total) }), ` de compras (${nomeLoja(loja)}, embalagens inteiras)`),
    botao('Fazer lista de compras', 'principal', () => abrirCompras([r], p, loja, true)),
    el('ul', { className: 'ingredientes' }, ...r.ingredientes.map(([linha, nome]) =>
      // Nas receitas inglesas, o nome em português vem à frente
      el('li', {}, (r.ingles || INGLESES.includes(r.fonte)) && nome ? el('strong', { textContent: `${nome}: ` }) : null, escalar(linha, pessoas / r.pessoas)))),
    ver,
    el('div', { className: 'acoes' },
      botao('Fechar', 'discreto', () => janela.close()),
      noPlano ? botao('Tirar do plano', '', () => {
        guardar({ refeicoes: guardado().refeicoes.filter((l) => l !== r.link), noCesto: false });
        janela.close();
      }) : botao('Pôr no plano', '', () => {
        const atuais = guardado().refeicoes ?? [];
        if (atuais.length >= 14) { avisoNoEcra('O plano já tem 14 refeições. Tira uma primeiro.'); return; }
        guardar({ refeicoes: [...atuais, r.link], inicio: guardado().inicio ?? hoje(), noCesto: false });
        janela.close();
        avisoNoEcra('Ficou no plano.');
      })));
  if (!janela.open) janela.showModal();
  janela.scrollTop = 0;
}

// ---------- Procurar receitas ----------
let quantasMostrar = 30;
export async function desenharReceitas(novasLojas) {
  lojas = novasLojas;
  await carregar();
  if (!receitas) return;
  const termos = semAcentos($('texto-receitas').value).split(/[,\s]+/).filter((x) => x.length > 1);
  const base = ($('so-servem').checked ? filtrar(receitas, prefs()) : receitas).filter((r) => r.guardada || !$('so-guardadas').checked);
  // Cada palavra tem de aparecer no título ou nos ingredientes; título primeiro
  const achadas = base.map((r) => {
    const titulo = semAcentos(r.titulo);
    const tudo = `${titulo} ${semAcentos(r.ingredientes.flatMap(([l, n]) => [l, n ?? '']).join(' '))}`;
    return { r, n: termos.every((t) => titulo.includes(t)) ? 2 : termos.every((t) => tudo.includes(t)) ? 1 : 0 };
  }).filter((x) => x.n).sort((a, b) => b.n - a.n || Boolean(b.r.foto) - Boolean(a.r.foto)) // as que não têm foto ficam para o fim
    .map((x) => x.r);
  $('conta-receitas').textContent = `${achadas.length} ${achadas.length === 1 ? 'receita' : 'receitas'}`;
  $('lista-receitas').replaceChildren(...achadas.slice(0, quantasMostrar).map((r) => {
    const preco = r.soVideo ? 0 : custoPorPessoa(r);
    return linhaReceita(r, null, preco ? el('span', { className: 'preco', title: 'Por pessoa', textContent: `${euros(preco)}/pes.` }) : null);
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
$('so-servem').onchange = () => desenharReceitas(lojas);
$('so-guardadas').onchange = () => { quantasMostrar = 30; desenharReceitas(lojas); };
$('mais-receitas').onclick = () => { quantasMostrar += 30; desenharReceitas(lojas); };
