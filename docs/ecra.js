// ============================================================
// AJUDAS DE ECRÃ usadas pelo app.js e pelo ecra-plano.js
// ============================================================
export const $ = (id) => document.getElementById(id);

// Cria um elemento. O texto entra sempre como texto simples (por segurança).
export function el(tipo, props = {}, ...filhos) {
  const e = Object.assign(document.createElement(tipo), props);
  e.append(...filhos.filter(Boolean));
  return e;
}

let relogio;
const aviso = $('aviso'); // guardado aqui, porque as janelas apagam o que têm dentro quando mudam
// botao = { texto, acao }, para poder voltar atrás
export function avisoNoEcra(texto, botao) {
  // Se houver uma janela aberta, o aviso tem de ir para dentro dela, senão fica tapado
  ([...document.querySelectorAll('dialog[open]')].at(-1) ?? document.body).append(aviso);
  aviso.replaceChildren(texto, ...(botao ? [el('button', { type: 'button', textContent: botao.texto, onclick: () => { aviso.hidden = true; botao.acao(); } })] : []));
  aviso.hidden = false;
  clearTimeout(relogio);
  relogio = setTimeout(() => { aviso.hidden = true; }, 5000);
}

// 1250 -> "1,25 kg"; 300 -> "300 g"
export const peso = (g) => g >= 1000 ? `${(g / 1000).toLocaleString('pt-PT', { maximumFractionDigits: 2 })} kg` : `${Math.round(g)} g`;
