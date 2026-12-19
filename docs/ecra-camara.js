// ============================================================
// CÂMARA: aponta para o código de barras e o artigo fica riscado.
//  1. Código já conhecido da família: risca logo.
//  2. Código novo: pergunta que artigo é. Da próxima vez já sabe.
// As imagens nunca saem do telemóvel nem são guardadas.
// ============================================================
import * as dados from './dados-familia.js';
import { $, el } from './ecra.js';
import { produtosDoItem } from './precos.js';
import { chave, codigoValido, mesmoNome, nomeDoProduto, parecidos } from './codigos.js';

const { estado } = dados;
const janela = $('janela-camara');
const video = $('video');
let lojas = {};
let imagem = null;     // a ligação à câmara
let detetor = null;    // o leitor de códigos que já vem no Android
let aPerguntar = false; // há uma pergunta no ecrã: não ler mais nada
let ultimo = { codigo: '', quando: 0 };

export async function abrirCamara(novasLojas) {
  lojas = novasLojas;
  aPerguntar = false;
  ultimo = { codigo: '', quando: 0 };
  $('form-codigo').reset();
  janela.showModal();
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
    if (porRiscar) { riscar(porRiscar); return; }
    if (iguais.length) { mostrar(`${conhecido}: já estava no carrinho.`); return; }
    perguntar(c, conhecido, '');
    return;
  }
  aPerguntar = true;
  mostrar('A procurar o produto…');
  // Códigos da própria loja (começados por 2) não existem em mais lado nenhum
  const p = c.length === 7 ? null : await nomeDoProduto(codigo);
  if (janela.open) perguntar(c, p?.nome ?? '', p?.marca ?? '');
}

function riscar(item) {
  dados.alterar(item.id, { riscado: true, riscado_por: estado.eu || null });
  aPerguntar = false;
  const faltam = estado.itens.filter((i) => !i.riscado).length;
  mostrar(`✔ ${item.nome}. ${faltam ? `Faltam ${faltam}.` : 'Já está tudo!'}`,
    botao('Anular', 'discreto', () => { dados.alterar(item.id, { riscado: false, riscado_por: null }); mostrar(`${item.nome} voltou à lista.`); }));
}

// Código novo: escolher o artigo. A app fica a saber para a próxima
function perguntar(c, nome, marca) {
  aPerguntar = true;
  const porRiscar = estado.itens.filter((i) => !i.riscado);
  const nomes = new Map(porRiscar.map((i) => [i.id, Object.values(produtosDoItem(lojas, i)).map((p) => p.nome).join(' ')]));
  const provaveis = parecidos(nome, porRiscar, nomes).slice(0, 3);
  const resto = porRiscar.filter((i) => !provaveis.includes(i)).sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
  const escolha = (i, classe) => botao(i.nome, classe, () => { dados.aprenderCodigo(c, i.nome); riscar(i); });
  const novo = el('input', { value: nome, maxLength: 120, placeholder: 'Nome do artigo', ariaLabel: 'Nome do artigo novo' });
  const juntar = el('form', { className: 'linha-codigo', onsubmit: (e) => {
    e.preventDefault();
    const n = novo.value.trim();
    if (!n) { novo.focus(); return; }
    dados.adicionar(n);
    const item = estado.itens.at(-1);
    dados.aprenderCodigo(c, n);
    riscar(item);
  } }, novo, el('button', { textContent: 'Juntar' }));
  mostrar(nome ? `${nome}${marca ? ` (${marca})` : ''}` : 'Não conheço este código.',
    porRiscar.length ? el('p', { textContent: 'Qual é, na tua lista?' }) : null,
    el('div', { className: 'escolhas' }, ...provaveis.map((i) => escolha(i, 'principal')), ...resto.map((i) => escolha(i, ''))),
    el('p', { textContent: 'Não está na lista? Junta-o já ao carrinho:' }), juntar,
    botao('Ignorar', 'discreto', () => { aPerguntar = false; mostrar('Aponta para o próximo código.'); }));
}

const botao = (texto, classe, aoTocar) => el('button', { type: 'button', className: classe, textContent: texto, onclick: aoTocar });
function mostrar(texto, ...mais) {
  $('resultado-codigo').replaceChildren(el('p', { className: 'lido', textContent: texto }), ...mais.filter(Boolean));
}
$('fechar-camara').onclick = () => janela.close();
