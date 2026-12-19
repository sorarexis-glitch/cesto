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
import { existsSync, readFileSync } from 'node:fs';
import { lerIngrediente, porNome, semAcentos } from '../docs/ingredientes.js';

// O ingrediente principal define a "base" do prato, para a semana ser variada
const BASES = [
  ['porco', /porco|entrecosto/], ['frango', /frango|peru|pato/], ['carne', /vaca|carne|borrego|coelho|hambúrguer/],
  ['peixe', /./, 'peixe'], ['marisco', /./, 'marisco'], ['enchidos', /./, 'porco'], ['leguminosas', /feijão$|grão|lentilhas|tofu|favas/],
  ['ovos', /^ovos/], ['massa e arroz', /massa|esparguete|arroz|noodles|cuscuz|quinoa/], ['legumes', /./],
];
// Não são refeições
const FORA = /^(molho|base de|dicas?|\d+ dicas|como |pate|maionese|massa de|caldo de|manteiga|marinada|tempero)|\b(cocktail|bolo|mousse|pudim|gelado|sobremesa|bolachas?|biscoitos?|receitas|ideias|truques|menu|stuffing|gravy|sauce recipe|dip|cake|pickled?|chutney|stock)\b/;

// ---------- Tipo de prato e comida vegan ----------
const LETRAS = { S: 'sopa', E: 'entrada', P: 'prato', C: 'principal', A: 'acompanhamento', D: 'sobremesa', O: 'outro' };
// recolha/tipos.txt: link -> { tipo, vegan } das receitas já vistas uma a uma
const VISTAS = new Map(readFileSync(new URL('tipos.txt', import.meta.url), 'utf8').split(/\r?\n/)
  .filter((l) => l.trim() && !l.startsWith('#')).map((l) => {
    const [letra, link] = l.split(' | ');
    return [link, { tipo: LETRAS[letra[0]], vegan: { '+': true, '-': false }[letra[1]] }];
  }));
// O que enche o prato: gramas por pessoa a partir das quais já não falta acompanhamento
const ENCHE = { batatas: 80, 'batata-doce': 80, arroz: 35, 'arroz carolino': 35, 'arroz basmati': 35, esparguete: 35, massa: 35,
  'massa para lasanha': 25, noodles: 30, cuscuz: 30, quinoa: 30, 'massa folhada': 30, 'massa de pizza': 40, 'pão': 40, tortilhas: 30,
  broa: 40, 'feijão': 60, 'grão-de-bico': 60, lentilhas: 30, 'puré de batata': 80, 'batata palha': 30, 'farinha de milho': 30, castanhas: 50, favas: 80 };
// Palavras de origem animal que podem aparecer escritas na linha, mesmo que o dicionário não as marque
const ANIMAL = /\b(mel|honey|gelatina|gelatine?|caldos? de (carne|galinha|peixe|marisco)|(chicken|beef|fish|lamb) (stock|broth)|caldo knorr|molho ingles|worcestershire|molho de (peixe|ostras?)|(fish|oyster) sauce|banha|lard|presunto|carne|peixe|meat|fish|queijos?|cheese|leite|milk|natas|cream|ovos?|eggs?|manteiga|butter|iogurtes?|yogh?urt|kimchi|ghee|paneer|labneh|burrata)\b/;
// ... e as que parecem, mas são vegetais
const VEGETAL = /leite de (coco|amendoa|aveia|soja|arroz)|(coconut|oat|soya?|almond) (milk|cream)|manteiga de (amendoim|amendoa|caju)|(peanut|almond) butter|feijao[- ]manteiga|butter beans|(natas|manteiga|iogurte|queijo|leite|maionese|bebida|creme) (vegan[oa]?|vegeta(l|is)|de soja|de aveia|de coco)|(vegan|plant-based|dairy-free) \w+/g;
export function eVegan(ingredientes, marcas) {
  if (!ingredientes.length || marcas.some((m) => /^(carne|porco|peixe|marisco|ovo|leite)$/.test(m))) return false;
  // Uma linha que não se percebe pode esconder qualquer coisa: nesse caso não se diz que é vegan
  return !ingredientes.some(([linha, nome]) => !nome || nome === 'mel' || ANIMAL.test(semAcentos(linha).replace(VEGETAL, '')));
}

export function preparar(link, r) {
  const titulo = r.titulo.replace(/u003c.*?(u003e|$)/g, '').replace(/u0022/g, '"').replace(/u0026(amp;)?/g, '&') // restos de código de alguns sites
    .replace(/[\s,-]*Roteiro Gastronómico de Portugal$/i, '').replace(/,\s*receitas$/i, '').replace(/^Receitas,\s*/i, '').replace(/\s+recipe$/i, '').trim();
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
  // O nome do prato também conta: às vezes o peixe só aparece no título
  const noTitulo = (lerIngrediente(titulo) && porNome.get(lerIngrediente(titulo).nome).marcas.filter((m) => /^(peixe|marisco)$/.test(m))) || [];
  const marcas = [...new Set([...nomes.flatMap((n) => porNome.get(n).marcas), ...noTitulo])].filter((m) => m !== 'despensa');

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
  // Tipo: primeiro o que foi visto à mão; nas receitas novas decide esta regra
  const visto = VISTAS.get(link);
  const temQueijoOuOvo = comida.some((n) => /^(queijo (?!parmes|creme)|requeijão|ovos)/.test(n) && soma[n] >= 25);
  const encheMesmo = nomes.some((n) => soma[n] >= ENCHE[n]);
  const tipo = visto?.tipo ?? (sopa ? 'sopa' : r.guardada && !serve ? 'outro'
    : /^(mini|croquet|riss[oó]i|patanisc|chamuc|bruschett|crostini|tostas?\b|empadas|folhados|past[eé]i?s de|espetadinha)|\b(rissoles|croquettes|bites|wings)\b/.test(t) ? 'entrada'
    : /^(sandes|sanduiche|wrap|burrito|taco|pizza|quiche)/.test(t) ? 'prato'
    : /^salada|salad$/.test(t) && !encheMesmo ? 'acompanhamento'
    : ['massa e arroz', 'legumes'].includes(base) && !temQueijoOuOvo ? 'acompanhamento'
      : encheMesmo ? 'prato' : 'principal');
  const vegan = visto?.vegan ?? eVegan(ingredientes, marcas);
  return { link, fonte: r.fonte, titulo, foto: r.foto ?? undefined, pessoas, certo: Boolean(r.pessoas ?? linhaPessoas), minutos: r.minutos,
    aparelhos: r.aparelhos, base, tipo, vegan: vegan || undefined, marcas, ingredientes,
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
  // O SaborIntenso não deixa mostrar as fotografias fora do site dele: mais vale contar como sem foto
  for (const r of Object.values(receitas)) if (r.foto?.includes('saborintenso.com')) r.foto = null;
  const todas = [
    ...lerGuardadas(await ler('receitas-instagram.txt'), 'Instagram', 'https://www.instagram.com/p/'),
    ...lerGuardadas(await ler('receitas-tiktok.txt'), 'TikTok', 'https://www.tiktok.com/'),
    ...Object.entries(receitas),
  ];
  const prontas = todas.map(([link, r]) => preparar(link, r)).filter(Boolean);
  await writeFile(new URL('../docs/dados/receitas.json', import.meta.url),
    '[\n' + prontas.map((r) => JSON.stringify(r)).join(',\n') + '\n]\n');
  console.log(`${prontas.length} receitas prontas de ${todas.length} (${prontas.filter((r) => r.foto).length} com foto, ${prontas.filter((r) => r.guardada).length} guardadas); ${prontas.filter((r) => r.vegan).length} vegan`);
  console.log(prontas.reduce((o, r) => ({ ...o, [r.tipo]: (o[r.tipo] ?? 0) + 1 }), {}));
}
