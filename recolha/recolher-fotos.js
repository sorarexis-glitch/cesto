// ============================================================
// FOTOGRAFIAS QUE FALTAM
// Volta a abrir as receitas que ainda não têm foto e guarda só o
// ENDEREÇO da fotografia (a imagem continua no site original).
// foto: null quer dizer "já se viu e não tem".
//
// No fim confirma se as imagens guardadas ainda existem e tira as que foram apagadas.
//
// Correr:  node recolha/recolher-fotos.js
// ============================================================
import { readFile, writeFile } from 'node:fs/promises';
import { lerFoto, fotoExiste } from './ler-receitas.js';

const FICHEIRO = new URL('receitas-base.json', import.meta.url);
const base = JSON.parse(await readFile(FICHEIRO, 'utf8'));
const PAUSA = { '24Kitchen': 5, 'Clara de Sousa': 120 }; // segundos que cada site pede; os outros, 2
const porSite = {};
for (const [link, r] of Object.entries(base.receitas)) {
  if (r.foto !== undefined) continue;
  if (r.fonte === 'Gastronomias') { r.foto = null; continue; } // site antigo, sem fotografias
  (porSite[r.fonte] ??= []).push(link);
}
await Promise.all(Object.entries(porSite).map(async ([fonte, links]) => {
  let boas = 0, erros = 0;
  for (const link of links) {
    if (erros > 5) break;
    await new Promise((ok) => setTimeout(ok, (PAUSA[fonte] ?? 2) * 1000));
    try {
      const r = await fetch(link, { headers: { 'User-Agent': 'cesto-app/1.0 (lista de compras familiar)' }, signal: AbortSignal.timeout(30000) });
      if (!r.ok) throw new Error('resposta ' + r.status);
      base.receitas[link].foto = lerFoto(await r.text());
      if (base.receitas[link].foto) boas++;
      erros = 0;
    } catch { erros++; }
  }
  console.log(`${fonte}: ${boas} fotos em ${links.length}`);
}));
// Confirmar as fotografias, um site de cada vez em paralelo
const porFonte = Object.groupBy(Object.values(base.receitas).filter((r) => r.foto), (r) => r.fonte);
await Promise.all(Object.entries(porFonte).map(async ([fonte, receitas]) => {
  let apagadas = 0;
  for (const r of receitas) {
    if (!await fotoExiste(r.foto)) { r.foto = null; apagadas++; }
    await new Promise((ok) => setTimeout(ok, 300));
  }
  console.log(`${fonte}: ${apagadas} fotos já não existem, em ${receitas.length}`);
}));
const linhas = Object.entries(base.receitas).map(([u, r]) => `${JSON.stringify(u)}:${JSON.stringify(r)}`).join(',\n');
await writeFile(FICHEIRO, `{"receitas":{\n${linhas}\n},\n"recusadas":${JSON.stringify(base.recusadas)}}\n`);
