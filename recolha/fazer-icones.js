// Desenha o ícone da app (um cesto branco em fundo verde) e grava-o em PNG.
// Só é preciso voltar a correr se quiseres mudar o ícone:  node recolha/fazer-icones.js
import { deflateSync, crc32 } from 'node:zlib';
import { writeFileSync } from 'node:fs';

// Que cor tem cada ponto? (x e y vão de 0 a 1)
function cor(x, y) {
  const verde = [20, 83, 45], branco = [255, 255, 255], amarelo = [255, 216, 61];
  const d = Math.hypot(x - 0.5, y - 0.46);
  if (y < 0.46 && d > 0.16 && d < 0.2) return branco;                        // a asa
  if (y >= 0.44 && y <= 0.51 && x > 0.23 && x < 0.77) return amarelo;        // a borda
  const meia = 0.23 - (y - 0.51) * 0.25;                                     // o cesto estreita para baixo
  if (y > 0.53 && y < 0.74 && Math.abs(x - 0.5) < meia) {
    const risca = Math.abs(((x - 0.5) / meia * 2.5 + 10) % 1 - 0.5) < 0.1;   // riscas verticais
    return risca && y > 0.57 && y < 0.7 ? verde : branco;
  }
  return verde;
}

function png(lado) {
  const linhas = [];
  for (let j = 0; j < lado; j++) {
    const linha = Buffer.alloc(1 + lado * 3);
    for (let i = 0; i < lado; i++) {
      const soma = [0, 0, 0]; // média de 9 pontos, para as bordas ficarem suaves
      for (let a = 0; a < 9; a++) cor((i + (a % 3 + 0.5) / 3) / lado, (j + (Math.floor(a / 3) + 0.5) / 3) / lado).forEach((v, k) => { soma[k] += v; });
      soma.forEach((v, k) => { linha[1 + i * 3 + k] = v / 9; });
    }
    linhas.push(linha);
  }
  const bloco = (tipo, dados) => {
    const corpo = Buffer.concat([Buffer.from(tipo), dados]);
    const tam = Buffer.alloc(4), crc = Buffer.alloc(4);
    tam.writeUInt32BE(dados.length); crc.writeUInt32BE(crc32(corpo));
    return Buffer.concat([tam, corpo, crc]);
  };
  const cab = Buffer.alloc(13);
  cab.writeUInt32BE(lado, 0); cab.writeUInt32BE(lado, 4); cab[8] = 8; cab[9] = 2;
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), bloco('IHDR', cab),
    bloco('IDAT', deflateSync(Buffer.concat(linhas))), bloco('IEND', Buffer.alloc(0))]);
}
for (const n of [192, 512]) writeFileSync(new URL(`../docs/icones/icone-${n}.png`, import.meta.url), png(n));
