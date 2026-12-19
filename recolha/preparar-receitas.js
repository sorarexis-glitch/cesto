// ============================================================
// PREPARAR RECEITAS PARA A APP
// Lê recolha/receitas-base.json (o que veio dos sites), percebe cada
// ingrediente com o dicionário e escreve docs/dados/receitas.json.
// Junta também as receitas guardadas no TikTok e no Instagram, que estão em
// recolha/receitas-tiktok.txt e recolha/receitas-instagram.txt.
// Se melhorares o dicionário, basta correr isto outra vez:
//    node recolha/preparar-receitas.js
// ============================================================
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { lerIngrediente, porNome, semAcentos } from '../docs/ingredientes.js';

// O ingrediente principal define a "base" do prato, para a semana ser variada
const BASES = [
  ['porco', /porco|entrecosto/], ['frango', /frango|peru|pato/], ['carne', /vaca|carne|borrego|coelho|hambúrguer/],
  ['peixe', /./, 'peixe'], ['marisco', /./, 'marisco'], ['enchidos', /./, 'porco'], ['leguminosas', /feijão$|grão|lentilhas|tofu|favas/],
  ['ovos', /^ovos/], ['massa e arroz', /massa|esparguete|arroz|noodles|cuscuz|quinoa/], ['legumes', /./],
];
// Não são refeições
const FORA = /^(molho|base de|dicas?|\d+ dicas|como |pate|maionese|massa de|caldo de|manteiga|marinada|tempero)|\b(cocktail|bolo|mousse|pudim|gelado|sobremesa|bolachas?|biscoitos?|receitas|ideias|truques|menu|stuffing|gravy|sauce recipe|dip|cake|pickled?|chutney|stock)\b/;

export function preparar(link, r) {
  const titulo = r.titulo.replace(/,\s*receitas$/i, '').replace(/^Receitas,\s*/i, '').replace(/\s+recipe$/i, '');
  // Alguns sites misturam nas listas "Para 4 pessoas", subtítulos e papel de alumínio
  const linhaPessoas = r.ingredientes.map((l) => l.match(/^para\s+(\d+)(?:\s*(?:a|-)\s*\d+)?\s+(?:pessoas?|doses)/i)?.[1]).find(Boolean);
  const limpos = r.ingredientes.filter((l) => !/^(para|finaliza|tempo de|papel|pel[ií]cula|folhas? de alum|ingredientes|por[cç][aã]o|pessoas)\b/i.test(l));
  const ingredientes = limpos.map((linha) => {
    const i = lerIngrediente(linha);
    return i ? [linha, i.nome, i.gramas] : [linha];
  });
  const conhecidos = ingredientes.filter((i) => i[1]);
  const t = semAcentos(titulo);
  // As guardadas pela família ficam sempre (até os doces), mas só vão ao plano se forem mesmo uma refeição
  let serve = !(FORA.test(t) || conhecidos.length < 3 || conhecidos.length / ingredientes.length < 0.7);
  if (!serve && !r.guardada) return null;

  const pessoas = r.pessoas ?? (Number(linhaPessoas) || 4); // quando o site não diz, quase sempre é para 4
  const soma = {};
  for (const [, nome, g] of conhecidos) soma[nome] = (soma[nome] ?? 0) + g / pessoas;
  const nomes = Object.keys(soma);
  const marcas = [...new Set(nomes.flatMap((n) => porNome.get(n).marcas))].filter((m) => m !== 'despensa');

  // Doces: muito açúcar e nada de carne ou peixe
  if ((soma['açúcar'] ?? 0) > 20 && !/carne|peixe|marisco/.test(marcas)) serve = false;
  // Uma refeição precisa de qualquer coisa que encha: pelo menos 120 g por pessoa, e não só temperos
  const comida = nomes.filter((n) => !porNome.get(n).marcas.includes('despensa'));
  const peso = comida.reduce((s, n) => s + soma[n], 0);
  // Quantidades absurdas (mais de 1,5 kg por pessoa) são linhas mal escritas no site
  if (peso < 120 || peso > 1500) serve = false;
  if (r.guardada && /^(ovos marinados|quatro|pao|nuvem|salgado|pizza de longa)/.test(t)) serve = false; // petiscos e lanches
  if (!serve && !r.guardada) return null;

  const sopa = /^creme de\b|\b(sopas?|caldo verde|canja|soup)\b/.test(t);
  const base = sopa ? 'sopa' : BASES.find(([, palavra, marca]) => comida.some((n) =>
    palavra.test(n) && (!marca || porNome.get(n).marcas.includes(marca)) && soma[n] >= 25))?.[0] ?? 'legumes';
  // Arroz ou legumes sozinhos são acompanhamento: aparecem nas Receitas, mas não no plano
  const refeicao = serve && (!['massa e arroz', 'legumes'].includes(base) 
    || comida.some((n) => /^(queijo (?!parmes|creme)|requeijão|ovos)/.test(n) && soma[n] >= 25));
  return { link, fonte: r.fonte, titulo, foto: r.foto ?? undefined, pessoas, certo: Boolean(r.pessoas ?? linhaPessoas), minutos: r.minutos,
    aparelhos: r.aparelhos, base, refeicao, marcas, ingredientes,
    guardada: r.guardada, ingles: r.ingles, soVideo: r.soVideo };
}

// ---------- Receitas guardadas no TikTok e no Instagram ----------
// Cada linha: link | título | pessoas | aparelhos | ingredientes separados por ";"
const INGLES = /\b(cups?|tbsps?|tsps?|teaspoons?|tablespoons?|chicken|butter|garlic|flour|onions?|cheese|pepper|sugar)\b/gi;
export function lerGuardadas(texto, fonte, raiz) {
  return texto.split('\n').filter((l) => l.trim() && !l.startsWith('#')).map((l) => {
    const [codigo, titulo, pessoas, aparelhos, linhas] = l.split(' | ').map((x) => x.trim());
    const ingredientes = (linhas ?? '').split(';').map((x) => x.trim()).filter(Boolean);
    const foto = `fotos/${codigo.split('/').at(-1)}.jpg`; // miniatura guardada em docs/fotos
    return [raiz + codigo + (fonte === 'Instagram' ? '/' : ''), {
      fonte, titulo, foto: existsSync(new URL(`../docs/${foto}`, import.meta.url)) ? foto : undefined,
      pessoas: Number(pessoas) || null, minutos: null, aparelhos: (aparelhos ?? '').split(/[ ,]+/).filter(Boolean), ingredientes,
      guardada: true, soVideo: ingredientes.length ? undefined : true, ingles: (linhas?.match(INGLES)?.length ?? 0) > 3 || undefined,
    }];
  });
}

if (process.argv[1]?.endsWith('preparar-receitas.js')) {
  const ler = (ficheiro) => readFile(new URL(ficheiro, import.meta.url), 'utf8');
  const { receitas } = JSON.parse(await ler('receitas-base.json'));
  // Uma foto repetida em muitas receitas é a imagem geral do site, não é a do prato
  const vezes = {};
  for (const r of Object.values(receitas)) if (r.foto) vezes[r.foto] = (vezes[r.foto] ?? 0) + 1;
  for (const r of Object.values(receitas)) if (vezes[r.foto] > 3) r.foto = null;
  const todas = [
    ...lerGuardadas(await ler('receitas-instagram.txt'), 'Instagram', 'https://www.instagram.com/p/'),
    ...lerGuardadas(await ler('receitas-tiktok.txt'), 'TikTok', 'https://www.tiktok.com/'),
    ...Object.entries(receitas),
  ];
  const prontas = todas.map(([link, r]) => preparar(link, r)).filter(Boolean);
  await writeFile(new URL('../docs/dados/receitas.json', import.meta.url),
    '[\n' + prontas.map((r) => JSON.stringify(r)).join(',\n') + '\n]\n');
  console.log(`${prontas.length} receitas prontas de ${todas.length} (${prontas.filter((r) => r.foto).length} com foto, ${prontas.filter((r) => r.guardada).length} guardadas); ${prontas.filter((r) => r.refeicao).length} servem de refeição`);
}
