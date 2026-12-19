// ============================================================
// LEITOR DE CÓDIGOS DE BARRAS (feito para esta app)
// O Android traz um leitor, mas nalguns telemóveis não funciona.
// Este funciona sempre, sem rede e sem programas de fora.
//
// Como lê: traça linhas por cima da imagem, mede a largura de cada
// barra e de cada espaço e compara com o desenho de cada algarismo.
// Só aceita o código se o algarismo de controlo bater certo.
// ============================================================
import { codigoValido } from './codigos.js';

// Larguras de espaço, barra, espaço, barra para os algarismos de 0 a 9
const L = ['3211', '2221', '2122', '1411', '1132', '1231', '1114', '1312', '1213', '3112'].map((x) => [...x].map(Number));
const G = L.map((x) => [...x].reverse()); // a outra forma de desenhar os mesmos algarismos
// A mistura das duas formas na metade esquerda diz qual é o primeiro algarismo
const PRIMEIRO = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

// Transforma uma linha de luz (0 a 255) em larguras alternadas: branco, preto, branco, preto…
function larguras(luz, janela) {
  const n = luz.length;
  // Claro ou escuro decide-se em comparação com a vizinhança, por causa das sombras
  const limite = new Float32Array(n);
  const passo = Math.max(2, janela >> 2);
  const blocos = Math.ceil(n / passo);
  const min = new Float32Array(blocos).fill(255), max = new Float32Array(blocos);
  for (let i = 0; i < n; i++) {
    const b = (i / passo) | 0;
    if (luz[i] < min[b]) min[b] = luz[i];
    if (luz[i] > max[b]) max[b] = luz[i];
  }
  for (let b = 0; b < blocos; b++) {
    let a = 255, z = 0;
    for (let k = Math.max(0, b - 2); k <= Math.min(blocos - 1, b + 2); k++) { a = Math.min(a, min[k]); z = Math.max(z, max[k]); }
    const meio = z - a < 24 ? -1 : (a + z) / 2; // sem contraste: é tudo fundo
    for (let i = b * passo; i < Math.min(n, (b + 1) * passo); i++) limite[i] = meio;
  }
  const saida = [];
  let preto = false, inicio = 0;
  for (let i = 0; i < n; i++) {
    const agora = luz[i] < limite[i];
    if (agora === preto) continue;
    // Onde é que a luz cruza o limite, com casas decimais
    let onde = i;
    if (i && limite[i] >= 0 && luz[i] !== luz[i - 1]) onde = i - 1 + Math.min(1, Math.max(0, (limite[i] - luz[i - 1]) / (luz[i] - luz[i - 1])));
    saida.push(onde - inicio);
    inicio = onde; preto = agora;
  }
  saida.push(n - inicio);
  return saida;
}

// Que algarismo é este? Devolve o mais parecido, se for parecido que chegue
function algarismo(r, i, engorda, formas) {
  const sinal = i % 2 ? -1 : 1; // nas larguras, as posições ímpares são barras pretas
  const a = r[i] + sinal * engorda, b = r[i + 1] - sinal * engorda, c = r[i + 2] + sinal * engorda, d = r[i + 3] - sinal * engorda;
  const modulo = (a + b + c + d) / 7;
  let melhor = null, segundo = 9;
  for (const [letra, tabela] of formas) {
    for (let n = 0; n < 10; n++) {
      const t = tabela[n];
      const erro = (Math.abs(a / modulo - t[0]) + Math.abs(b / modulo - t[1]) + Math.abs(c / modulo - t[2]) + Math.abs(d / modulo - t[3]));
      if (!melhor || erro < melhor.erro) { segundo = melhor?.erro ?? 9; melhor = { n, letra, erro }; } else if (erro < segundo) segundo = erro;
    }
  }
  return melhor.erro < 1.7 && segundo - melhor.erro > 0.12 ? melhor : null;
}

// Tenta ler um código que começa na barra i. metade = 6 algarismos (EAN-13) ou 4 (EAN-8)
function lerDaqui(r, i, metade) {
  const barras = 11 + metade * 8;
  if (i + barras > r.length) return null;
  let total = 0;
  for (let k = i; k < i + barras; k++) total += r[k];
  const modulo = total / (11 + metade * 14);
  if (modulo < 0.8) return null;
  // À volta do código tem de haver um bocado de branco
  if (r[i - 1] < modulo * 4 || (r[i + barras] ?? 0) < modulo * 4) return null;
  // As barras de guarda (princípio, meio e fim) têm todas a largura de um módulo
  const meio = i + 3 + metade * 4;
  const guardas = [i, i + 1, i + 2, meio, meio + 1, meio + 2, meio + 3, meio + 4, i + barras - 3, i + barras - 2, i + barras - 1];
  let pretas = 0, brancas = 0, np = 0, nb = 0;
  for (const g of guardas) {
    if (r[g] > modulo * 2.2 || r[g] < modulo * 0.15) return null;
    if ((g - i) % 2) { brancas += r[g]; nb++; } else { pretas += r[g]; np++; }
  }
  // Tinta a mais ou imagem desfocada engordam as barras todas por igual: desconta-se
  const engorda = (pretas / np - brancas / nb) / 2;
  let texto = '', letras = '', erro = 0;
  for (let k = 0; k < metade * 2; k++) {
    const esquerda = k < metade;
    const a = algarismo(r, esquerda ? i + 3 + k * 4 : meio + 5 + (k - metade) * 4, engorda, esquerda && metade === 6 ? [['L', L], ['G', G]] : [['L', L]]);
    if (!a) return null;
    texto += a.n; erro += a.erro;
    if (esquerda) letras += a.letra;
  }
  if (metade === 6) {
    const p = PRIMEIRO.indexOf(letras);
    if (p < 0) return null;
    texto = p + texto;
  }
  return codigoValido(texto) ? { codigo: texto, erro: erro / (metade * 2) } : null;
}

// Procura um código numa linha de luz, nos dois sentidos
export function lerLinha(luz) {
  for (const janela of [luz.length >> 5, luz.length >> 4, luz.length >> 6]) {
    const r = larguras(luz, Math.max(8, janela));
    if (r.length < 43) continue;
    // Ao contrário (telemóvel de pernas para o ar). As barras pretas têm de ficar nas posições ímpares
    const tras = [...r].reverse();
    if (r.length % 2 === 0) tras.unshift(0);
    for (const lado of [r, tras]) {
      for (let i = 1; i + 43 <= lado.length; i += 2) {
        const achado = lerDaqui(lado, i, 6) ?? lerDaqui(lado, i, 4);
        if (achado) return achado;
      }
    }
  }
  return null;
}

// Procura um código numa imagem. cinza = luz de cada ponto, linha a linha.
// Devolve { codigo, vezes }: em quantas linhas apareceu o mesmo código
export function lerImagem(cinza, largura, altura) {
  const votos = new Map();
  const ver = (x0, y0, x1, y1) => {
    const n = Math.round(Math.hypot(x1 - x0, y1 - y0));
    if (n < 80) return;
    // Cada ponto é a média de 3, atravessados à linha: tira o ruído da câmara
    const dx = (x1 - x0) / n, dy = (y1 - y0) / n;
    const luz = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let soma = 0;
      for (let k = -1; k <= 1; k++) {
        const x = Math.min(largura - 1, Math.max(0, Math.round(x0 + dx * i - dy * k * 1.5)));
        const y = Math.min(altura - 1, Math.max(0, Math.round(y0 + dy * i + dx * k * 1.5)));
        soma += cinza[y * largura + x];
      }
      luz[i] = soma / 3;
    }
    const a = lerLinha(luz);
    if (a) votos.set(a.codigo, (votos.get(a.codigo) ?? 0) + 1);
  };
  const L1 = largura - 1, A1 = altura - 1;
  // Linhas deitadas e em pé, do meio para fora
  for (let k = 0; k < 21; k++) {
    const f = 0.5 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.045;
    ver(0, A1 * f, L1, A1 * f);
    ver(L1 * f, 0, L1 * f, A1);
  }
  // Linhas inclinadas, para quem segura o telemóvel torto
  if (!votos.size) {
    const raio = Math.hypot(largura, altura) / 2;
    for (const graus of [15, 30, 45, 60, 75, 105, 120, 135, 150, 165]) {
      const a = (graus * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
      for (const lado of [0, -0.07, 0.07, -0.14, 0.14, -0.21, 0.21]) {
        const x = largura / 2 - s * lado * raio * 2, y = altura / 2 + c * lado * raio * 2;
        // Só a parte da linha que fica dentro da imagem
        let t0 = -raio * 2, t1 = raio * 2;
        for (const [p, d, fim] of [[x, c, L1], [y, s, A1]]) {
          if (Math.abs(d) < 1e-6) continue;
          const u = -p / d, v = (fim - p) / d;
          t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
        }
        if (t1 > t0) ver(x + c * t0, y + s * t0, x + c * t1, y + s * t1);
      }
    }
  }
  const [melhor] = [...votos].sort((a, b) => b[1] - a[1]);
  return melhor ? { codigo: melhor[0], vezes: melhor[1] } : null;
}

// Passa uma imagem (da câmara ou uma fotografia) para tons de cinzento e lê-a.
// maximo = tamanho a que se reduz; meio = olhar só para o centro, com mais pormenor
let tela;
export function lerDe(origem, larguraReal, alturaReal, { maximo = 1280, meio = false } = {}) {
  tela ??= document.createElement('canvas');
  const parte = meio ? 0.55 : 1;
  const lw = larguraReal * parte, lh = alturaReal * parte;
  const escala = Math.min(1, maximo / Math.max(lw, lh));
  const w = tela.width = Math.round(lw * escala), h = tela.height = Math.round(lh * escala);
  const c = tela.getContext('2d', { willReadFrequently: true });
  c.drawImage(origem, (larguraReal - lw) / 2, (alturaReal - lh) / 2, lw, lh, 0, 0, w, h);
  const { data } = c.getImageData(0, 0, w, h);
  const cinza = new Uint8Array(w * h);
  for (let i = 0, j = 0; i < cinza.length; i++, j += 4) cinza[i] = (data[j] * 77 + data[j + 1] * 150 + data[j + 2] * 29) >> 8;
  return lerImagem(cinza, w, h);
}
