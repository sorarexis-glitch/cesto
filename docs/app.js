// ============================================================
// A APP: desenha o ecrã e reage aos toques.
//  - dados-familia.js trata da lista partilhada
//  - precos.js trata dos preços e das contas
//  - ecra-plano.js desenha o plano semanal e as receitas
//  - ecra-camara.js lê os códigos de barras
// ============================================================
import * as dados from './dados-familia.js';
import { NOMES as LOJAS, lojaDaFamilia, preparar, procurar, produtosDoItem, mesmoTamanho, custo, total, euros } from './precos.js';
import { $, el, avisoNoEcra, peso } from './ecra.js';
import { desenharPlano, desenharReceitas } from './ecra-plano.js';
import { abrirCamara } from './ecra-camara.js';
import { arrumar } from './corredores.js';
import { mesmoNome } from './codigos.js';

const { estado } = dados;
let lojasAutomaticas = {}; // preços que o robô recolhe
let lojas = {};        // essas mais o Intermarché, com os preços escritos pela família
let modo = null;       // loja que estamos a ver: 'continente', 'pingodoce' ou 'misto'
let itemAberto = null; // artigo aberto na janela

let separador = 'cesto'; // ecrã aberto: 'cesto', 'plano' ou 'receitas'

// ---------- Desenhar tudo ----------
function desenhar() {
  const dentro = Boolean(estado.familia);
  $('ecra-entrar').hidden = dentro;
  $('ecra-lista').hidden = !dentro;
  if (!dentro) return;

  $('nome-familia').textContent = estado.familia.nome;
  $('ligacao').textContent = !dados.temServidor ? 'Só neste telemóvel'
    : estado.fila.length ? 'Por enviar' : estado.ligado ? '' : 'Sem ligação';

  const daFamilia = lojaDaFamilia('intermarche', estado.codigos, estado.precosLidos);
  lojas = daFamilia ? { ...lojasAutomaticas, intermarche: daFamilia } : lojasAutomaticas;

  // Separadores: Cesto, Plano, Receitas
  document.querySelectorAll('[data-separador]').forEach((b) => {
    if (b.dataset.separador === separador) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  $('ecra-cesto').hidden = separador !== 'cesto';
  $('ecra-plano').hidden = separador !== 'plano';
  $('ecra-receitas').hidden = separador !== 'receitas';
  if (separador === 'plano') desenharPlano(lojasAutomaticas);
  if (separador === 'receitas') desenharReceitas(lojasAutomaticas);
  if (separador !== 'cesto') return;

  // Produto de cada loja para cada artigo
  const produtos = new Map(estado.itens.map((i) => [i.id, produtosDoItem(lojas, i)]));
  const nomes = Object.keys(lojas);
  const modos = nomes.length > 1 ? [...nomes, 'misto'] : nomes;
  const totais = Object.fromEntries(modos.map((m) => [m, total(estado.itens, produtos, m)]));

  // Loja mais barata: primeiro a que tem mais artigos com preço, depois o menor total
  const barata = [...nomes].sort((a, b) =>
    totais[a].semPreco - totais[b].semPreco || totais[a].tudo - totais[b].tudo)[0];
  const haDiferenca = new Set(nomes.map((n) => totais[n].tudo.toFixed(2))).size > 1;
  const favorita = estado.familia.loja_favorita;
  const atual = modos.includes(modo) ? modo : modos.includes(favorita) ? favorita : barata;

  // Botões das lojas
  $('lojas').replaceChildren(...modos.map((m) => {
    const nota = totais[m].semPreco ? modos.length > 3 ? `faltam ${totais[m].semPreco}` : `${totais[m].semPreco} sem preço`
      : m === 'misto' ? 'Cada um no melhor'
        : m === barata && haDiferenca ? 'Mais barato' : '\u00a0';
    const b = el('button', { type: 'button', className: 'loja' },
      el('span', { textContent: (m === favorita ? '★ ' : '') + (LOJAS[m] ?? 'Dividir') }),
      el('strong', { textContent: euros(totais[m].tudo) }),
      el('small', { textContent: nota }));
    b.setAttribute('aria-pressed', m === atual);
    b.onclick = () => { modo = m; desenhar(); };
    return b;
  }));
  const t = totais[atual];
  $('resumo').textContent = !t ? 'Ainda sem preços.'
    : `No carrinho: ${euros(t.noCarrinho)} de ${euros(t.tudo)}`;

  // Linhas da lista
  const quais = (riscado) => estado.itens.filter((i) => i.riscado === riscado).sort((a, b) => a.criado_em.localeCompare(b.criado_em));
  const linhas = (itens) => itens.map((i) => linha(i, produtos.get(i.id), atual));
  // O que falta comprar vai arrumado por corredores. Se for tudo do mesmo, não vale a pena o título
  const grupos = arrumar(quais(false), produtos);
  $('por-comprar').replaceChildren(...grupos.map((g) => el('section', {},
    grupos.length > 1 ? el('h3', { className: 'corredor', textContent: g.nome }) : null,
    el('ul', { className: 'lista' }, ...linhas(g.itens)))));
  $('riscados').replaceChildren(...linhas(quais(true)));
  $('zona-riscados').hidden = !estado.itens.some((i) => i.riscado);
  $('lista-vazia').hidden = estado.itens.length > 0;
}

function linha(item, produtos, atual) {
  const c = custo(item, produtos, atual);
  const p = c?.produto;
  const visto = el('input', { type: 'checkbox', checked: item.riscado, ariaLabel: `Riscar ${item.nome}` });
  visto.onchange = () => dados.alterar(item.id, { riscado: visto.checked, riscado_por: visto.checked ? estado.eu || null : null });

  const qtd = Number(item.quantidade);
  const detalhe = c?.manual ? 'Preço escrito à mão'
    : p ? [atual === 'misto' ? LOJAS[p.loja] : null, (item.gramas && c.embalagens > 1 && !/a peso/.test(p.embalagem) ? `${c.embalagens} × ` : '') + p.nome, p.embalagem].filter(Boolean).join(', ')
      : 'Sem preço. Toca para escolher.';
  const abrir = el('button', { type: 'button', className: 'artigo' },
    el('span', { className: 'nome', textContent: item.gramas ? `${item.nome}, ${peso(item.gramas)}` : (qtd !== 1 ? `${qtd} × ` : '') + item.nome }),
    el('span', { className: 'detalhe', textContent: item.riscado && item.riscado_por ? `Riscado por ${item.riscado_por}` : detalhe }));
  abrir.onclick = () => abrirItem(item.id);

  return el('li', { className: item.riscado ? 'riscado' : '' },
    el('label', { className: 'visto' }, visto), abrir,
    el('span', { className: 'preco', textContent: c ? euros(c.valor) : '–' }));
}

// ---------- Janela de um artigo: quantidade e produto de cada loja ----------
function abrirItem(id) {
  itemAberto = id;
  desenharItem();
  $('janela-item').showModal();
  // Em cada loja, desce até ao produto que está escolhido
  document.querySelectorAll('#janela-item .opcoes').forEach((lista) => {
    const escolhida = lista.querySelector('[aria-pressed=true]');
    if (escolhida) lista.scrollTop = escolhida.offsetTop - lista.offsetTop - 4;
  });
  $('janela-item').scrollTop = 0;
}

function desenharItem() {
  const janela = $('janela-item');
  const item = estado.itens.find((i) => i.id === itemAberto);
  if (!item) { janela.close(); return; }
  const mudar = (d) => { dados.alterar(item.id, d); desenharItem(); };
  const escolhidos = produtosDoItem(lojas, item);

  const qtd = Number(item.quantidade);
  // Artigos que vieram do plano contam-se em gramas; os outros em embalagens
  const gramas = Number(item.gramas) || 0;
  const passo = gramas >= 1000 ? 250 : 50;
  const botao = (texto, rotulo, sentido) => {
    const novo = gramas ? gramas + sentido * passo : qtd + sentido;
    const b = el('button', { type: 'button', textContent: texto, ariaLabel: rotulo, disabled: novo < 1 || novo > (gramas ? 50000 : 999) });
    b.onclick = () => mudar(gramas ? { gramas: novo } : { quantidade: novo });
    return b;
  };
  const manual = el('input', { inputMode: 'decimal', placeholder: 'Ex.: 1,99', value: item.preco_manual != null ? String(item.preco_manual).replace('.', ',') : '' });
  manual.onchange = () => {
    const texto = manual.value.trim();
    const n = parseFloat(texto.replace(',', '.'));
    if (texto && !(n >= 0 && n < 10000)) { avisoNoEcra('Escreve só o preço, por exemplo 1,99.'); return; }
    mudar({ preco_manual: texto ? n : null });
  };

  // Mudar o nome procura os produtos outra vez
  const nome = el('input', { value: item.nome, maxLength: 120 });
  nome.onchange = () => {
    const n = nome.value.trim();
    if (n && n !== item.nome) mudar({ nome: n, escolhas: {} }); else nome.value = item.nome;
  };

  const zonas = Object.keys(lojas).map((loja) => {
    const atual = escolhidos[loja];
    const opcoes = procurar(lojas[loja], item.nome, 20);
    if (atual && !opcoes.some((o) => o.id === atual.id)) opcoes.unshift(atual);
    return el('section', {}, el('h3', { textContent: LOJAS[loja] }),
      opcoes.length ? el('div', { className: 'opcoes' }, ...opcoes.map((o) => {
        const b = el('button', { type: 'button', className: 'opcao' },
          el('span', {}, el('span', { className: 'nome', textContent: o.nome }),
            el('span', { className: 'detalhe', textContent: [o.marca, o.embalagem, o.precoUnidade ? `${euros(o.precoUnidade)}/${o.unidade}` : ''].filter(Boolean).join(', ') })),
          el('span', { className: 'preco', textContent: euros(o.preco) }));
        b.setAttribute('aria-pressed', o.id === atual?.id);
        b.onclick = () => mudar({ escolhas: { ...item.escolhas, [loja]: o.id }, preco_manual: null });
        return b;
      })) : el('p', { className: 'pequeno', textContent: 'Não encontrei. Tenta um nome mais simples ou escreve o preço.' }));
  });

  const [a, b] = Object.values(escolhidos);
  const apagar = el('button', { type: 'button', className: 'discreto perigo', textContent: 'Tirar da lista' });
  apagar.onclick = () => {
    janela.close();
    const copia = { ...item };
    dados.apagar(item.id);
    avisoNoEcra(`${copia.nome} saiu da lista.`, { texto: 'Anular', acao: () => dados.adicionar(copia.nome, copia) });
  };
  const fechar = el('button', { type: 'button', className: 'principal', textContent: 'Feito' });
  fechar.onclick = () => janela.close();

  // Guarda as posições, para nada saltar para o topo a cada toque
  const posicao = janela.scrollTop;
  const antes = [...janela.querySelectorAll('.opcoes')].map((x) => x.scrollTop);
  janela.replaceChildren(...[
    el('h2', { textContent: item.nome }),
    el('div', { className: 'quantidade' }, botao('−', 'Menos', -1), el('strong', { textContent: gramas ? peso(gramas) : qtd }), botao('+', 'Mais', 1)),
    !gramas && a && b && !mesmoTamanho(a, b) ? el('p', { className: 'nota', textContent: 'As embalagens escolhidas têm tamanhos diferentes. Compara pelo preço por litro ou quilo.' }) : null,
    ...zonas,
    el('label', { textContent: 'Nome na lista' }, nome),
    el('label', { textContent: 'Preço à mão (vale para todas as lojas)' }, manual),
    el('div', { className: 'acoes' }, apagar, fechar),
  ].filter(Boolean));
  if (janela.open) {
    janela.querySelectorAll('.opcoes').forEach((x, i) => { x.scrollTop = antes[i] ?? 0; });
    janela.scrollTop = posicao;
  }
}

// ---------- Juntar artigos ----------
function juntar(texto, extra) {
  // "leite, 2 arroz, pão" -> três artigos, o arroz com quantidade 2
  for (const parte of extra ? [texto] : texto.split(/[,\n;]+/)) {
    const [, n, nome] = parte.trim().match(/^(?:(\d{1,3})\s*x?\s+)?(.+)$/i) ?? [];
    if (!nome) continue;
    const quantos = extra ? 1 : Math.max(1, Number(n) || 1);
    const igual = estado.itens.find((i) => !i.gramas && mesmoNome(i.nome, extra ? texto : nome));
    if (!igual) { dados.adicionar(extra ? texto : nome, { quantidade: quantos, ...extra }); continue; }
    // Já lá está: soma em vez de repetir. Se estava riscado, volta à lista
    const quantidade = igual.riscado ? quantos : Math.min(999, Number(igual.quantidade) + quantos);
    dados.alterar(igual.id, igual.riscado ? { riscado: false, riscado_por: null, quantidade } : { quantidade });
    avisoNoEcra(quantidade === 1 ? `${igual.nome} voltou à lista.` : `${igual.nome}: agora são ${quantidade}.`);
  }
  $('texto-juntar').value = '';
  $('sugestoes').hidden = true;
}

$('form-juntar').onsubmit = (e) => { e.preventDefault(); juntar($('texto-juntar').value); };

// Sugestões de produtos enquanto se escreve
$('texto-juntar').oninput = () => {
  const texto = $('texto-juntar').value;
  const achados = texto.trim().length < 3 || texto.includes(',') ? []
    : Object.values(lojas).flatMap((l) => procurar(l, texto, 3));
  $('sugestoes').hidden = !achados.length;
  $('sugestoes').replaceChildren(...achados.map((p) => {
    const b = el('button', { type: 'button', className: 'opcao' },
      el('span', {}, el('span', { className: 'nome', textContent: p.nome }),
        el('span', { className: 'detalhe', textContent: `${LOJAS[p.loja]}, ${p.embalagem || p.marca}` })),
      el('span', { className: 'preco', textContent: euros(p.preco) }));
    b.onclick = () => { juntar(p.nome, { escolhas: { [p.loja]: p.id } }); $('texto-juntar').focus(); };
    return el('li', {}, b);
  }));
};

$('abrir-camara').onclick = () => abrirCamara(lojas);

$('limpar').onclick = () => {
  const riscados = estado.itens.filter((i) => i.riscado);
  if (confirm(`Tirar ${riscados.length} artigo(s) riscado(s) da lista de toda a família?`)) riscados.forEach((i) => dados.apagar(i.id));
};

// ---------- Janela da família ----------
$('abrir-definicoes').onclick = () => {
  $('zona-codigo').hidden = !estado.familia.codigo;
  $('codigo').textContent = estado.familia.codigo?.replace(/(.{5})(.{5})/, '$1-$2') ?? '';
  $('favorita').replaceChildren(el('option', { value: '', textContent: 'Nenhum (mostrar o mais barato)' }),
    ...Object.entries(LOJAS).map(([v, n]) => el('option', { value: v, textContent: n })));
  $('favorita').value = estado.familia.loja_favorita ?? '';
  $('data-precos').textContent = Object.entries(lojas).map(([n, l]) =>
    l.daFamilia ? `${LOJAS[n]}: ${l.produtos.length} preços escritos por vocês.`
      : `${LOJAS[n]}: ${l.produtos.length} produtos, preços de ${new Date(l.atualizado).toLocaleDateString('pt-PT')}.`).join(' ');
  // O número da versão é o nome da cópia guardada no telemóvel ("cesto-6")
  window.caches?.keys().then((nomes) => {
    const n = Math.max(0, ...nomes.map((x) => Number(x.match(/^cesto-(\d+)$/)?.[1] ?? 0)));
    $('versao').textContent = n ? `Versão ${n}. Atualiza-se sozinha.` : '';
  });
  $('janela-definicoes').showModal();
};
$('favorita').onchange = () => { modo = null; dados.definirFavorita($('favorita').value); };
$('partilhar').onclick = async () => {
  // O código vai depois do "#": essa parte do link nunca é enviada ao servidor
  const url = `${location.origin}${location.pathname}#${estado.familia.codigo}`;
  const texto = `Entra na nossa lista de compras. Código: ${$('codigo').textContent}`;
  if (navigator.share) await navigator.share({ title: 'Cesto', text: texto, url }).catch(() => {});
  else { await navigator.clipboard.writeText(`${texto}\n${url}`); avisoNoEcra('Convite copiado.'); }
};
document.querySelectorAll('[data-fechar]').forEach((b) => { b.onclick = () => b.closest('dialog').close(); });
// Tocar fora da janela também fecha
document.querySelectorAll('dialog').forEach((d) => { d.onclick = (e) => { if (e.target === d) d.close(); }; });

// ---------- Separadores ----------
document.querySelectorAll('[data-separador]').forEach((b) => {
  b.onclick = () => { separador = b.dataset.separador; scrollTo(0, 0); desenhar(); };
});

// ---------- Entrar ----------
const form = $('form-entrar');
if (location.hash.length > 5) {
  form.codigo.value = location.hash.slice(1); // veio de um convite
  history.replaceState(null, '', location.pathname);
}
form.onsubmit = async (e) => {
  e.preventDefault();
  const nome = form.nome.value.trim();
  const codigo = form.codigo.value.trim();
  if (!nome) return;
  const botao = form.querySelector('button');
  botao.disabled = true;
  $('erro-entrar').textContent = '';
  try {
    await (codigo ? dados.entrarFamilia(codigo, nome) : dados.criarFamilia(`Família de ${nome}`.slice(0, 60), nome));
  } catch (erro) {
    $('erro-entrar').textContent = /Código errado/.test(erro.message)
      ? 'Esse código não existe. Confirma com quem te convidou.'
      : 'Não consegui entrar. Vê se tens rede e tenta outra vez.';
    console.error(erro);
  }
  botao.disabled = false;
};

// ---------- Arranque ----------
dados.iniciar(desenhar, avisoNoEcra);
desenhar();
fetch('dados/precos.json').then((r) => r.json())
  .then((d) => { lojasAutomaticas = preparar(d); desenhar(); })
  .catch(() => avisoNoEcra('Não consegui abrir os preços. A lista funciona na mesma.'));

// ---------- Instalar ----------
// Aberta no browser (e não como app), mostra um botão para instalar
const comoApp = matchMedia('(display-mode: standalone)').matches;
let convite = null; // o Chrome avisa quando está pronto para instalar
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); convite = e; });
addEventListener('appinstalled', () => { $('instalar').hidden = true; });
$('instalar').hidden = comoApp || !/Android/i.test(navigator.userAgent);
$('botao-instalar').onclick = async () => {
  if (convite) { const c = convite; convite = null; await c.prompt(); return; }
  $('ajuda-instalar').hidden = false; // o Chrome não deixou: explicar como se faz à mão
};

// ---------- Atualizações ----------
// A app procura uma versão nova sempre que se abre ou se volta a ela.
// Quando a versão nova está pronta, recarrega sozinha.
if ('serviceWorker' in navigator) {
  const jaInstalada = Boolean(navigator.serviceWorker.controller);
  const recarregar = () => {
    // Não interromper quem está a meio de alguma coisa
    if (document.querySelector('dialog[open]') || $('texto-juntar').value) setTimeout(recarregar, 2000);
    else location.reload();
  };
  let pedido = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (jaInstalada && !pedido) { pedido = true; recarregar(); }
  });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((registo) => {
    document.addEventListener('visibilitychange', () => { if (!document.hidden) registo.update().catch(() => {}); });
  }).catch((e) => console.warn('Sem modo offline:', e.message));
}
