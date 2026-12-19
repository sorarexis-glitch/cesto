// ============================================================
// PREPARAR RECEITAS PARA A APP
// Lê recolha/receitas-base.json (o que veio dos sites), percebe cada
// ingrediente com o dicionário e escreve docs/dados/receitas.json.
// Se melhorares o dicionário, basta correr isto outra vez:
//    node recolha/preparar-receitas.js
// ============================================================
import { readFile, writeFile } from 'node:fs/promises';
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
  if (FORA.test(t) || conhecidos.length < 3 || conhecidos.length / ingredientes.length < 0.7) return null;

  const pessoas = r.pessoas ?? (Number(linhaPessoas) || 4); // quando o site não diz, quase sempre é para 4
  const soma = {};
  for (const [, nome, g] of conhecidos) soma[nome] = (soma[nome] ?? 0) + g / pessoas;
  const nomes = Object.keys(soma);
  const marcas = [...new Set(nomes.flatMap((n) => porNome.get(n).marcas))].filter((m) => m !== 'despensa');

  // Doces: muito açúcar e nada de carne ou peixe
  if ((soma['açúcar'] ?? 0) > 20 && !/carne|peixe|marisco/.test(marcas)) return null;
  // Uma refeição precisa de qualquer coisa que encha: pelo menos 120 g por pessoa, e não só temperos
  const comida = nomes.filter((n) => !porNome.get(n).marcas.includes('despensa'));
  const peso = comida.reduce((s, n) => s + soma[n], 0);
  // Quantidades absurdas (mais de 1,5 kg por pessoa) são linhas mal escritas no site
  if (peso < 120 || peso > 1500) return null;

  const sopa = /\b(sopas?|creme de|caldo verde|canja|soup)\b/.test(t);
  const base = sopa ? 'sopa' : BASES.find(([, palavra, marca]) => comida.some((n) =>
    palavra.test(n) && (!marca || porNome.get(n).marcas.includes(marca)) && soma[n] >= 25))?.[0] ?? 'legumes';
  // Arroz ou legumes sozinhos são acompanhamento: aparecem nas Receitas, mas não no plano
  const refeicao = !['massa e arroz', 'legumes'].includes(base) 
    || comida.some((n) => /^(queijo (?!parmes|creme)|requeijão|ovos)/.test(n) && soma[n] >= 25);
  return { link, fonte: r.fonte, titulo, pessoas, certo: Boolean(r.pessoas ?? linhaPessoas), minutos: r.minutos,
    aparelhos: r.aparelhos, base, refeicao, marcas, ingredientes };
}

if (process.argv[1]?.endsWith('preparar-receitas.js')) {
  const { receitas } = JSON.parse(await readFile(new URL('receitas-base.json', import.meta.url), 'utf8'));
  const prontas = Object.entries(receitas).map(([link, r]) => preparar(link, r)).filter(Boolean);
  await writeFile(new URL('../docs/dados/receitas.json', import.meta.url),
    '[\n' + prontas.map((r) => JSON.stringify(r)).join(',\n') + '\n]\n');
  console.log(`${prontas.length} receitas prontas de ${Object.keys(receitas).length}; ${prontas.filter((r) => r.refeicao).length} servem de refeição`);
}
