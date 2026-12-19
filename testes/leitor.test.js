// Testes do leitor de códigos: desenha códigos em más condições e vê se os lê
import test from 'node:test';
import assert from 'node:assert/strict';
import { lerImagem } from '../docs/leitor.js';

const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const R = L.map((x) => [...x].map((b) => 1 - b).join('')), G = R.map((x) => [...x].reverse().join(''));
const P = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
function barras(c) {
  if (c.length === 8) return '101' + [...c.slice(0, 4)].map((d) => L[d]).join('') + '01010' + [...c.slice(4)].map((d) => R[d]).join('') + '101';
  return '101' + [...c.slice(1, 7)].map((d, i) => (P[c[0]][i] === 'L' ? L : G)[d]).join('') + '01010' + [...c.slice(7)].map((d) => R[d]).join('') + '101';
}
// Números "ao acaso" sempre iguais, para o teste não mudar de dia para dia
export function acaso(semente) { let s = semente; return () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff); }

// modulo = largura da barra mais fina, em pontos; graus = inclinação; desfoque em pontos
export function desenhar(codigo, { modulo = 4, graus = 0, desfoque = 0, ruido = 0, preto = 30, branco = 220, sombra = 0, engorda = 0, w = 960, h = 720, semente = 1 } = {}) {
  const b = barras(codigo), a = (graus * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), n = acaso(semente);
  const img = new Float32Array(w * h);
  const cheio = (x) => { // quanto preto há na posição x (em módulos)
    const k = Math.floor(x), f = x - k;
    const e = engorda / 2;
    return b[k] === '1' || (f < e && b[k - 1] === '1') || (f > 1 - e && b[k + 1] === '1') ? 1 : 0;
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = x - w / 2, dy = y - h / 2, u = (dx * c + dy * s) / modulo + b.length / 2, v = -dx * s + dy * c;
    let tinta = 0;
    if (Math.abs(v) < modulo * 30 && u > -1 && u < b.length + 1) {
      const meio = Math.max(0.5, desfoque) / modulo; let q = 0;
      for (let k = -4; k <= 4; k++) q += cheio(u + (k / 4) * meio);
      tinta = q / 9;
    }
    const luz = 1 - sombra * (x / w);
    img[y * w + x] = Math.max(0, Math.min(255, (branco + (preto - branco) * tinta) * luz + (n() + n() + n() - 1.5) * ruido));
  }
  return [Uint8Array.from(img), w, h];
}
const le = (codigo, como) => lerImagem(...desenhar(codigo, como))?.codigo;

const CODIGOS = ['5601312508007', '5449000000996', '96385074', '2012345003453'];
for (const [nome, como] of Object.entries({
  'em boas condições': {}, 'pequeno ou longe': { modulo: 1.8 }, 'grande': { modulo: 7 }, 'desfocado': { modulo: 4, desfoque: 2.4 }, 'com ruído': { ruido: 60 },
  'às escuras': { preto: 15, branco: 60, ruido: 8 }, 'com sombra': { sombra: 0.7 }, 'um bocado torto': { graus: 12 }, 'em pé': { graus: 90 },
  'ao contrário': { graus: 180 }, 'na diagonal': { graus: 45, modulo: 3 }, 'inclinado': { graus: 37, modulo: 3 }, 'mal impresso': { engorda: 0.4 },
})) {
  test(`lê um código ${nome}`, () => { for (const c of CODIGOS) assert.equal(le(c, como), c, c); });
}
test('não inventa códigos onde não os há', () => {
  for (let i = 1; i <= 12; i++) {
    const n = acaso(i * 77), w = 640, h = 480, riscas = Array.from({ length: w }, () => (n() > 0.5 ? 220 : 30));
    const img = new Uint8Array(w * h);
    // riscas ao acaso, texto a fingir e ruído
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) img[y * w + x] = i % 3 === 0 ? n() * 255 : i % 3 === 1 ? riscas[(x / 3) | 0] : riscas[((x * 7 + ((y / 9) | 0) * 131) / 4 | 0) % w];
    const r = lerImagem(img, w, h);
    assert.ok(!r || r.vezes < 2, JSON.stringify(r));
  }
});
