// ============================================================
// CÂMARA: aponta para o código de barras e o artigo fica riscado.
//  1. Código já conhecido da família: risca logo.
//  2. Código novo: pergunta que artigo é. Da próxima vez já sabe.
// As imagens nunca saem do telemóvel nem são guardadas.
// ============================================================
import * as dados from './dados-familia.js';
import { $, el } from './ecra.js';
import { NOMES as LOJAS, euros, procurar, produtosDoItem } from './precos.js';
import { chave, codigoValido, mesmoNome, nomeDoProduto, obvio, parecidos } from './codigos.js';

const { estado } = dados;
const janela = $('janela-camara');
const video = $('video');
let lojas = {};
let imagem = null;     // a ligação à câmara
let detetor = null;    // o leitor de códigos que já vem no Android
let aPerguntar = false; // há uma pergunta no ecrã: não ler mais nada
// Códigos que o robô já tirou das páginas do Continente (número do produto)
const codigosLoja = fetch('dados/codigos.json').then((r) => r.json()).catch(() => ({}));
// Nomes dos produtos vendidos em Portugal (base livre Open Food Facts)
const nomesAbertos = fetch('dados/nomes.json').then((r) => r.json()).catch(() => ({}));
let ultimo = { codigo: '', quando: 0 };

export async function abrirCamara(novasLojas) {
  lojas = novasLojas;
  aPerguntar = false;
  ultimo = { codigo: '', quando: 0 };
  $('form-codigo').reset();
  $('onde-estou').value = onde();
  janela.showModal();
  document.activeElement?.blur(); // senão abre logo o teclado
  mostrar('Aponta para o código de barras.');
  if (!('BarcodeDetector' in window)) { semCamara('Este aparelho não lê códigos. Abre a app no Chrome do Android, ou escreve o número.'); return; }
  try {
    detetor ??= new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a'] });
    const nova = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } } });
    // A janela pode ter sido fechada enquanto o telemóvel pedia autorização
    if (!janela.open) { nova.getTracks().forEach((t) => t.stop()); return; }
    imagem = nova;
    video.srcObject = imagem;
    video.hidden = false;
    await video.play();
    // Botão da luz, se o telemóvel deixar
    const pista = imagem.getVideoTracks()[0];
    $('luz').hidden = !pista.getCapabilities?.().torch;
    $('luz').setAttribute('aria-pressed', 'false');
    $('luz').onclick = async () => {
      const acesa = $('luz').getAttribute('aria-pressed') !== 'true';
      await pista.applyConstraints({ advanced: [{ torch: acesa }] }).catch(() => {});
      $('luz').setAttribute('aria-pressed', acesa);
    };
    ler(imagem);
  } catch (e) {
    if (!janela.open) return;
    semCamara(e.name === 'NotAllowedError'
      ? 'A câmara está bloqueada. Autoriza-a nas definições do site, no cadeado ao lado do endereço, ou escreve o número.'
      : 'Não consegui abrir a câmara. Podes escrever o número do código.');
  }
}

// Em que supermercado estou? Fica lembrado neste telemóvel
const onde = () => localStorage.getItem('cesto.onde') ?? '';
$('onde-estou').onchange = () => localStorage.setItem('cesto.onde', $('onde-estou').value);

function semCamara(texto) { desligar(); mostrar(texto); }
function desligar() {
  imagem?.getTracks().forEach((t) => t.stop());
  imagem = null;
  video.srcObject = null;
  video.hidden = true;
  $('luz').hidden = true;
}
janela.addEventListener('close', desligar);
// Ao sair da app, desliga a câmara (poupa bateria)
document.addEventListener('visibilitychange', () => { if (document.hidden && janela.open) janela.close(); });

// Olha para a imagem umas 6 vezes por segundo
async function ler(minha) {
  while (imagem === minha) {
    if (!aPerguntar && video.readyState >= 2) {
      const achados = await detetor.detect(video).catch(() => []);
      const codigo = achados.map((a) => a.rawValue).find(codigoValido);
      // O mesmo código só volta a contar passados 4 segundos
      if (codigo && imagem === minha && !aPerguntar && (codigo !== ultimo.codigo || Date.now() - ultimo.quando > 4000)) await lido(codigo);
      if (codigo) ultimo = { codigo, quando: Date.now() };
    }
    await new Promise((r) => setTimeout(r, 160));
  }
}

$('form-codigo').onsubmit = (e) => {
  e.preventDefault();
  const codigo = $('numero-codigo').value.replace(/\D/g, '');
  if (!codigoValido(codigo)) { mostrar('Esse número não está certo. Confirma os algarismos por baixo das barras.'); return; }
  $('form-codigo').reset();
  lido(codigo);
};

// ---------- O que fazer com um código ----------
async function lido(codigo) {
  const c = chave(codigo);
  navigator.vibrate?.(60);
  const conhecido = estado.codigos[c];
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
  const daLoja = lojas.continente?.porId.get((await codigosLoja)[c]);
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
  const item = obvio(nome, estado.itens.filter((i) => !i.riscado));
  if (item) riscar(item, c, nome); else perguntar(c, nome, marca, produto);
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
  const novo = el('input', { value: nome, maxLength: 120, placeholder: 'Nome do artigo', ariaLabel: 'Nome do artigo novo' });
  // Junta ao cesto, já riscado. Se for um produto de uma loja, leva logo o preço
  const juntarNovo = (n, p) => {
    dados.adicionar(n, p ? { escolhas: { [p.loja]: p.id } } : {});
    const item = estado.itens.at(-1);
    dados.aprenderCodigo(c, item.nome);
    riscar(item, c);
  };
  const juntar = el('form', { className: 'linha-codigo', onsubmit: (e) => {
    e.preventDefault();
    const n = novo.value.trim();
    if (!n) { novo.focus(); return; }
    juntarNovo(n, produto && n === nome ? produto : null);
  } }, novo, el('button', { textContent: 'Juntar' }));
  // Enquanto se escreve, mostra os produtos das lojas com esse nome
  const sugestoes = el('div', { className: 'opcoes' });
  const sugerir = () => {
    const texto = novo.value.trim();
    const achados = texto.length < 3 ? [] : Object.values(lojas).flatMap((l) => procurar(l, texto, 6));
    sugestoes.replaceChildren(...achados.map((p) => el('button', { type: 'button', className: 'opcao', onclick: () => juntarNovo(p.nome, p) },
      el('span', {}, el('span', { className: 'nome', textContent: p.nome }),
        el('span', { className: 'detalhe', textContent: `${LOJAS[p.loja]}, ${p.embalagem}` })),
      el('span', { className: 'preco', textContent: euros(p.preco) }))));
  };
  novo.oninput = sugerir;
  if (!produto) sugerir();
  mostrar(nome ? `${nome}${marca ? ` (${marca})` : ''}` : 'Li o código, mas não sei o nome do produto.',
    porRiscar.length ? el('p', { textContent: 'Qual é, na tua lista?' }) : null,
    el('div', { className: 'escolhas' }, ...provaveis.map((i) => escolha(i, 'principal')), ...resto.map((i) => escolha(i, ''))),
    el('p', { textContent: nome ? 'Não está na lista? Junta-o já ao carrinho:' : 'Escreve o nome ou a marca e escolhe. Da próxima vez já sei:' }), juntar, sugestoes,
    botao('Ignorar', 'discreto', () => { aPerguntar = false; mostrar('Aponta para o próximo código.'); }));
}

const botao = (texto, classe, aoTocar) => el('button', { type: 'button', className: classe, textContent: texto, onclick: aoTocar });
function mostrar(texto, ...mais) {
  $('resultado-codigo').replaceChildren(el('p', { className: 'lido', textContent: texto }), ...mais.filter(Boolean));
}
$('fechar-camara').onclick = () => janela.close();
