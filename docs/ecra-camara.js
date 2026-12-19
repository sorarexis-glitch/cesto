// ============================================================
// CÂMARA: aponta para o código de barras. Há dois modos:
//  - "Pôr na lista": em casa, lê o que está a acabar e vai para a lista.
//  - "Já no carrinho": no supermercado, o artigo fica riscado.
// Código já conhecido da família: faz logo. Código novo: se não souber
// o nome, pergunta, e da próxima vez já sabe.
// As imagens nunca saem do telemóvel nem são guardadas.
// ============================================================
import * as dados from './dados-familia.js';
import { $, el } from './ecra.js';
import { NOMES as LOJAS, euros, procurar, produtosDoItem } from './precos.js';
import { chave, codigoValido, mesmoNome, nomeDoProduto, obvio, parecidos } from './codigos.js';
import { lerDe } from './leitor.js';

const { estado } = dados;
const janela = $('janela-camara');
const video = $('video');
let lojas = {};
let imagem = null;     // a ligação à câmara
let aPerguntar = false; // há uma pergunta no ecrã: não ler mais nada
// Códigos que o robô já tirou das páginas do Continente (número do produto)
const codigosLoja = fetch('dados/codigos.json').then((r) => r.json()).catch(() => ({}));
// Nomes dos produtos vendidos em Portugal (base livre Open Food Facts)
const nomesAbertos = fetch('dados/nomes.json').then((r) => r.json()).catch(() => ({}));
let ultimo = { codigo: '', quando: 0 };

export function abrirCamara(novasLojas) {
  lojas = novasLojas;
  aPerguntar = false;
  ultimo = { codigo: '', quando: 0 };
  $('form-codigo').reset();
  $('onde-estou').value = onde();
  mostrarModo();
  janela.showModal();
  document.activeElement?.blur(); // senão abre logo o teclado
  mostrar(APONTA);
  ligar();
}
const APONTA = 'Aponta para o código de barras.';

let vez = 0; // para não ligar a câmara duas vezes ao mesmo tempo
async function ligar() {
  const minhaVez = ++vez;
  try {
    // Muita definição, para as barras finas se verem bem
    const nova = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
    // A janela pode ter sido fechada enquanto o telemóvel pedia autorização
    if (!janela.open || minhaVez !== vez || document.hidden) { nova.getTracks().forEach((t) => t.stop()); return; }
    imagem = nova;
    video.srcObject = imagem;
    video.hidden = false;
    await video.play();
    prepararPista(imagem.getVideoTracks()[0]);
    ler(imagem);
  } catch (e) {
    if (!janela.open || minhaVez !== vez) return;
    desligar();
    mostrar(e.name === 'NotAllowedError'
      ? 'A câmara está bloqueada. Autoriza-a no cadeado ao lado do endereço, ou usa "Tirar fotografia".'
      : 'Não consegui abrir a câmara. Usa "Tirar fotografia" ou escreve o número.');
  }
}

// Foco, zoom e luz: só o que este telemóvel deixar
function prepararPista(pista) {
  const pode = pista.getCapabilities?.() ?? {};
  const mudar = (o) => pista.applyConstraints({ advanced: [o] }).catch(() => {});
  if (pode.focusMode?.includes('continuous')) mudar({ focusMode: 'continuous' });
  // De muito perto, as câmaras não focam. Com zoom, segura-se o telemóvel mais longe e fica nítido
  const perto = pode.zoom ? Math.min(2, pode.zoom.max) : 1;
  const zoom = (ligado) => { mudar({ zoom: ligado ? perto : Math.max(1, pode.zoom.min) }); $('zoom').setAttribute('aria-pressed', ligado); };
  $('zoom').hidden = !(perto > 1.2);
  if (perto > 1.2) { zoom(true); $('zoom').onclick = () => zoom($('zoom').getAttribute('aria-pressed') !== 'true'); }
  $('luz').hidden = !pode.torch;
  $('luz').setAttribute('aria-pressed', 'false');
  $('luz').onclick = () => {
    const acesa = $('luz').getAttribute('aria-pressed') !== 'true';
    mudar({ torch: acesa });
    $('luz').setAttribute('aria-pressed', acesa);
  };
}

// ---------- Os dois modos ----------
const paraLista = () => localStorage.getItem('cesto.modo') === 'lista';
function mostrarModo() {
  document.querySelectorAll('[data-modo]').forEach((b) => b.setAttribute('aria-pressed', (b.dataset.modo === 'lista') === paraLista()));
  $('zona-onde').hidden = paraLista(); // a loja só interessa no supermercado
}
document.querySelectorAll('[data-modo]').forEach((b) => {
  b.onclick = () => {
    localStorage.setItem('cesto.modo', b.dataset.modo);
    mostrarModo();
    aPerguntar = false;
    ultimo = { codigo: '', quando: 0 };
    mostrar(APONTA);
  };
});

// Em que supermercado estou? Fica lembrado neste telemóvel
const onde = () => localStorage.getItem('cesto.onde') ?? '';
$('onde-estou').onchange = () => localStorage.setItem('cesto.onde', $('onde-estou').value);

function desligar() {
  imagem?.getTracks().forEach((t) => t.stop());
  imagem = null;
  video.srcObject = null;
  video.hidden = true;
  $('luz').hidden = true;
  $('zoom').hidden = true;
}
janela.addEventListener('close', desligar);
// Ao sair da app, desliga a câmara (poupa bateria). Ao voltar, liga-a outra vez
document.addEventListener('visibilitychange', () => {
  if (!janela.open) return;
  if (document.hidden) desligar(); else if (!imagem) ligar();
});

// ---------- Ler ----------
// Primeiro tenta o leitor do Android, que é rápido. Se não existir, falhar ou
// ficar pendurado, usa-se só o nosso (leitor.js)
const FORMATOS = ['ean_13', 'ean_8', 'upc_a'];
const noMaximo = (promessa, ms) => Promise.race([promessa, new Promise((_, falha) => { setTimeout(() => falha(new Error('demorou')), ms); })]);
let doAndroid = null, falhas = 0;
if ('BarcodeDetector' in window) {
  BarcodeDetector.getSupportedFormats().then((todos) => {
    const formats = FORMATOS.filter((f) => todos.includes(f));
    if (formats.length) doAndroid = new BarcodeDetector({ formats });
  }).catch(() => {});
}
async function peloAndroid(origem) {
  if (!doAndroid) return null;
  try {
    const achados = await noMaximo(doAndroid.detect(origem), 1000);
    falhas = 0;
    return achados.map((a) => a.rawValue).find(codigoValido) ?? null;
  } catch {
    if (++falhas >= 3) doAndroid = null; // este telemóvel não ajuda: não se perde mais tempo
    return null;
  }
}

// Olha para a imagem várias vezes por segundo
async function ler(minha) {
  let voltas = 0, antes = '';
  const comeco = Date.now();
  while (imagem === minha) {
    if (!aPerguntar && video.readyState >= 2 && video.videoWidth) {
      let codigo = await peloAndroid(video);
      if (!codigo && imagem === minha) {
        // Uma vez a imagem toda, outra só o meio mas com toda a definição
        const nosso = lerDe(video, video.videoWidth, video.videoHeight, { meio: ++voltas % 2 === 0 });
        // Para não haver enganos, tem de se ver em duas linhas ou duas vezes seguidas
        if (nosso && (nosso.vezes > 1 || nosso.codigo === antes)) codigo = nosso.codigo;
        if (nosso) antes = nosso.codigo;
      }
      // O mesmo código só volta a contar passados 4 segundos
      if (codigo && imagem === minha && !aPerguntar && (codigo !== ultimo.codigo || Date.now() - ultimo.quando > 4000)) await lido(codigo);
      if (codigo) ultimo = { codigo, quando: Date.now() };
      // Não está a conseguir? Dar uma ajuda
      if (!ultimo.codigo && Date.now() - comeco > 8000 && $('resultado-codigo').textContent === APONTA) {
        mostrar('Ainda não consegui ler. Afasta o telemóvel a uns 20 cm e procura mais luz, ou usa "Tirar fotografia".');
      }
    }
    await new Promise((r) => setTimeout(r, 100));
  }
}

// Fotografia tirada com a câmara do telemóvel: foca melhor e não precisa de autorização
$('tirar-foto').onclick = () => $('foto-codigo').click();
$('foto-codigo').onchange = async () => {
  const [ficheiro] = $('foto-codigo').files;
  $('foto-codigo').value = '';
  if (!ficheiro) return;
  mostrar('A ler a fotografia…');
  const foto = await createImageBitmap(ficheiro).catch(() => null);
  let codigo = foto && await peloAndroid(foto);
  // O nosso tenta com vários tamanhos: o código pode estar perto ou longe
  for (const maximo of [1280, 2400, 800]) {
    if (foto && !codigo) codigo = lerDe(foto, foto.width, foto.height, { maximo })?.codigo;
    if (foto && !codigo) codigo = lerDe(foto, foto.width, foto.height, { maximo, meio: true })?.codigo;
  }
  foto?.close();
  if (codigo) { ultimo = { codigo, quando: Date.now() }; lido(codigo); }
  else mostrar('Não encontrei um código nessa fotografia. Tenta mais de frente e com luz, ou escreve o número.');
};

$('form-codigo').onsubmit = (e) => {
  e.preventDefault();
  const codigo = $('numero-codigo').value.replace(/\D/g, '');
  if (!codigoValido(codigo)) { mostrar('Esse número não está certo. Confirma os algarismos por baixo das barras.'); return; }
  $('form-codigo').reset();
  lido(codigo);
};

// ---------- O que fazer com um código ----------
const produtoDaLoja = async (c) => lojas.continente?.porId.get((await codigosLoja)[c]);
async function lido(codigo) {
  const c = chave(codigo);
  navigator.vibrate?.(60);
  const conhecido = estado.codigos[c];
  if (conhecido && paraLista()) { porNaLista(c, conhecido, await produtoDaLoja(c)); return; }
  if (conhecido) {
    const iguais = estado.itens.filter((i) => mesmoNome(i.nome, conhecido));
    const porRiscar = iguais.find((i) => !i.riscado);
    if (porRiscar) { riscar(porRiscar, c); return; }
    if (iguais.length) { mostrar(`${conhecido}: já estava no carrinho.`, pedirPreco(iguais[0], c)); return; }
    perguntar(c, conhecido, '');
    return;
  }
  aPerguntar = true;
  mostrar('A procurar o produto…');
  const daLoja = await produtoDaLoja(c);
  if (daLoja) {
    if (janela.open) decidir(c, daLoja.nome, [daLoja.marca, daLoja.embalagem].filter(Boolean).join(', '), daLoja);
    return;
  }
  // Códigos da própria loja (começados por 2) não existem em mais lado nenhum
  const guardado = (await nomesAbertos)[c];
  const p = guardado ? { nome: guardado[0], marca: guardado[1] } : c.length === 7 ? null : await nomeDoProduto(codigo);
  if (janela.open) decidir(c, p?.nome ?? '', p?.marca ?? '');
}

// Se for óbvio que artigo é, risca logo (há sempre o "Anular"). Senão, pergunta
function decidir(c, nome, marca, produto) {
  if (paraLista()) { if (nome) porNaLista(c, nome, produto); else perguntarNome(c); return; }
  const item = obvio(nome, estado.itens.filter((i) => !i.riscado));
  if (item) riscar(item, c, nome); else perguntar(c, nome, marca, produto);
}

// ---------- Modo "Pôr na lista" ----------
const precosDe = (item) => Object.values(produtosDoItem(lojas, item)).map((p) => `${LOJAS[p.loja]} ${euros(p.preco)}`).join(', ');

function porNaLista(c, nome, produto) {
  aPerguntar = false;
  nome = nome.slice(0, 120);
  if (estado.codigos[c] !== nome) dados.aprenderCodigo(c, nome);
  const porComprar = estado.itens.filter((i) => !i.riscado);
  const igual = porComprar.find((i) => mesmoNome(i.nome, nome)) ?? obvio(nome, porComprar);
  if (igual) {
    mostrar(`${igual.nome}: já está na lista.`,
      igual.gramas ? null : botao('Juntar mais 1', '', () => {
        const atual = estado.itens.find((i) => i.id === igual.id);
        if (!atual) return;
        dados.alterar(igual.id, { quantidade: Number(atual.quantidade) + 1 });
        mostrar(`✔ ${igual.nome}: agora são ${atual.quantidade}.`);
      }));
    return;
  }
  const escolhas = produto ? { [produto.loja]: produto.id } : {};
  // Estava riscado da última compra? Volta à lista em vez de ficar repetido
  const riscado = estado.itens.find((i) => i.riscado && !i.gramas && mesmoNome(i.nome, nome));
  if (riscado) dados.alterar(riscado.id, { riscado: false, riscado_por: null, quantidade: 1, escolhas: { ...riscado.escolhas, ...escolhas } });
  else dados.adicionar(nome, { escolhas });
  const item = riscado ?? estado.itens.at(-1);
  const precos = precosDe(item);
  mostrar(`✔ ${item.nome} está na lista.`,
    precos ? el('p', { className: 'pequeno', textContent: precos }) : null,
    el('div', { className: 'acoes' },
      botao('Mudar o nome', 'discreto', () => { dados.apagar(item.id); perguntarNome(c, item.nome); }),
      botao('Anular', 'discreto', () => { dados.apagar(item.id); mostrar(`${item.nome} saiu da lista.`); })));
}

// Ninguém sabe o nome deste código: escreve-se uma vez e a família fica a saber
function perguntarNome(c, nome = '') {
  aPerguntar = true;
  const { form, sugestoes } = caixaDoNome(nome, 'Pôr na lista', (n, p) => porNaLista(c, n, p), true);
  mostrar(nome ? 'Como lhe querem chamar?' : 'Li o código, mas não sei o nome do produto.',
    el('p', { className: 'pequeno', textContent: 'Escreve o nome ou a marca. Da próxima vez já sei.' }), form, sugestoes, ignorar());
}
const ignorar = () => botao('Ignorar', 'discreto', () => { aPerguntar = false; mostrar('Aponta para o próximo código.'); });

// Caixa para escrever um nome, com os produtos das lojas por baixo.
// aoEscolher(nome, produto): produto só existe se se tocou numa sugestão
function caixaDoNome(nome, textoBotao, aoEscolher, sugerirLogo) {
  const novo = el('input', { value: nome, maxLength: 120, placeholder: 'Nome do artigo', ariaLabel: 'Nome do artigo' });
  const form = el('form', { className: 'linha-codigo', onsubmit: (e) => {
    e.preventDefault();
    const n = novo.value.trim();
    if (n) aoEscolher(n); else novo.focus();
  } }, novo, el('button', { textContent: textoBotao }));
  const sugestoes = el('div', { className: 'opcoes' });
  const sugerir = () => {
    const texto = novo.value.trim();
    const achados = texto.length < 3 ? [] : Object.values(lojas).flatMap((l) => procurar(l, texto, 6));
    sugestoes.replaceChildren(...achados.map((p) => el('button', { type: 'button', className: 'opcao', onclick: () => aoEscolher(p.nome, p) },
      el('span', {}, el('span', { className: 'nome', textContent: p.nome }),
        el('span', { className: 'detalhe', textContent: `${LOJAS[p.loja]}, ${p.embalagem}` })),
      el('span', { className: 'preco', textContent: euros(p.preco) }))));
  };
  novo.oninput = sugerir;
  if (sugerirLogo) sugerir();
  return { form, sugestoes };
}

// No Intermarché não há preços automáticos: pede-se o da prateleira
function pedirPreco(item, c) {
  if (onde() !== 'intermarche') return null;
  const antes = estado.precosLidos[c];
  const caixa = el('input', { inputMode: 'decimal', maxLength: 8, ariaLabel: 'Preço no Intermarché',
    placeholder: antes ? `Antes: ${euros(antes.preco)}` : 'Preço, ex.: 1,99' });
  // Enquanto se escreve o preço, a câmara espera
  caixa.onfocus = () => { aPerguntar = true; };
  caixa.onblur = () => { setTimeout(() => { if (caixa.isConnected) aPerguntar = false; }, 300); };
  return el('form', { className: 'linha-codigo', onsubmit: (e) => {
    e.preventDefault();
    const preco = parseFloat(caixa.value.replace(',', '.'));
    if (!(preco > 0 && preco < 10000)) { caixa.focus(); return; }
    if (!estado.codigos[c]) dados.aprenderCodigo(c, item.nome);
    dados.guardarPreco(c, Math.round(preco * 100) / 100);
    escolherAqui(item, c);
    aPerguntar = false;
    mostrar(`✔ ${item.nome}: ${euros(preco)} no Intermarché.`);
  } }, caixa, el('button', { textContent: 'Guardar preço' }));
}
// Este é o produto que se comprou no Intermarché
function escolherAqui(item, c) {
  const atual = estado.itens.find((i) => i.id === item.id);
  if (atual) dados.alterar(item.id, { escolhas: { ...atual.escolhas, intermarche: c } });
}

function riscar(item, c, nome) {
  dados.alterar(item.id, { riscado: true, riscado_por: estado.eu || null });
  if (onde() === 'intermarche' && estado.precosLidos[c]) escolherAqui(item, c);
  aPerguntar = false;
  const faltam = estado.itens.filter((i) => !i.riscado).length;
  mostrar(`✔ ${item.nome}${nome ? ` (${nome})` : ''}. ${faltam ? `Faltam ${faltam}.` : 'Já está tudo!'}`,
    pedirPreco(item, c),
    botao('Anular', 'discreto', () => { dados.alterar(item.id, { riscado: false, riscado_por: null }); mostrar(`${item.nome} voltou à lista.`); }));
}

// Código novo: escolher o artigo. A app fica a saber para a próxima
function perguntar(c, nome, marca, produto) {
  aPerguntar = true;
  const porRiscar = estado.itens.filter((i) => !i.riscado);
  const nomes = new Map(porRiscar.map((i) => [i.id, Object.values(produtosDoItem(lojas, i)).map((p) => p.nome).join(' ')]));
  const provaveis = parecidos(nome, porRiscar, nomes).slice(0, 3);
  const resto = porRiscar.filter((i) => !provaveis.includes(i)).sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
  const escolha = (i, classe) => botao(i.nome, classe, () => { dados.aprenderCodigo(c, i.nome); riscar(i, c); });
  // Junta ao cesto, já riscado. Se for um produto de uma loja, leva logo o preço
  const juntarNovo = (n, p) => {
    dados.adicionar(n, p ? { escolhas: { [p.loja]: p.id } } : {});
    const item = estado.itens.at(-1);
    dados.aprenderCodigo(c, item.nome);
    riscar(item, c);
  };
  const { form, sugestoes } = caixaDoNome(nome, 'Juntar', (n, p) => juntarNovo(n, p ?? (n === nome ? produto : null)), !produto);
  mostrar(nome ? `${nome}${marca ? ` (${marca})` : ''}` : 'Li o código, mas não sei o nome do produto.',
    porRiscar.length ? el('p', { textContent: 'Qual é, na tua lista?' }) : null,
    el('div', { className: 'escolhas' }, ...provaveis.map((i) => escolha(i, 'principal')), ...resto.map((i) => escolha(i, ''))),
    el('p', { textContent: nome ? 'Não está na lista? Junta-o já ao carrinho:' : 'Escreve o nome ou a marca e escolhe. Da próxima vez já sei:' }), form, sugestoes, ignorar());
}

const botao = (texto, classe, aoTocar) => el('button', { type: 'button', className: classe, textContent: texto, onclick: aoTocar });
function mostrar(texto, ...mais) {
  $('resultado-codigo').replaceChildren(el('p', { className: 'lido', textContent: texto }), ...mais.filter(Boolean));
}
$('fechar-camara').onclick = () => janela.close();
