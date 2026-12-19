// ============================================================
// CORREDORES: arruma a lista pela ordem em que se anda no supermercado.
// Cada loja dá nomes diferentes às secções; aqui juntam-se todas.
// ============================================================
// A primeira regra que servir é a que conta
const REGRAS = [
  ['Congelados', /congelad|gelados|^gelo$/i],
  ['Bebé', /^beb[eé]( |\/|$)|chupetas/i],
  ['Frutas e legumes', /^frutas|ervas aromáticas frescas/i],
  ['Talho', /^(talho|porco|borrego|frango assado)/i],
  ['Peixaria', /^peixaria/i],
  ['Queijos e charcutaria', /^charcutaria|^frescos\/queijos/i],
  ['Leite, ovos e iogurtes', /^(laticínios|leite|iogurtes|manteiga|natas|ovos)/i],
  ['Padaria', /^padaria/i],
  ['Refeições prontas', /^(refeições|take|prato principal|massas, lasanhas|pizzas|salgados|saladas, sandes|sobremesas take|marcas\/marcas continente\/cozinha)/i],
  ['Bebidas', /^(bebidas e|águas|garrafeira|vinho|cervejas|sidras|licores|moscatel|champanhe|gin|whisky|outras bebidas)/i],
  ['Limpeza e casa', /^(limpeza|sacos do lixo|casa)/i],
  ['Higiene e beleza', /^(higiene|beleza)/i],
  ['Mercearia', /^(mercearia|bolachas|chá|café|cápsulas|achocolatados|bebidas de cereais|alternativas|suplementos|sem glúten|produtos biológicos)/i],
];
const OUTROS = 'Outros';
// A ordem no ecrã: frescos primeiro, congelados no fim da comida
export const ORDEM = ['Frutas e legumes', 'Talho', 'Peixaria', 'Queijos e charcutaria', 'Leite, ovos e iogurtes', 'Padaria', 'Refeições prontas',
  'Mercearia', 'Bebidas', 'Congelados', 'Limpeza e casa', 'Higiene e beleza', 'Bebé', OUTROS];

export const corredor = (categoria) => REGRAS.find(([, regra]) => regra.test(categoria ?? ''))?.[0] ?? OUTROS;

// Junta os artigos por corredor: [{ nome, itens }], já pela ordem certa.
// produtos: Map de item.id para os produtos encontrados em cada loja
export function arrumar(itens, produtos) {
  const grupos = new Map(ORDEM.map((n) => [n, []]));
  for (const i of itens) {
    const categorias = Object.values(produtos.get(i.id) ?? {}).map((p) => corredor(p.categoria));
    grupos.get(categorias.find((c) => c !== OUTROS) ?? OUTROS).push(i);
  }
  return [...grupos].filter(([, l]) => l.length).map(([nome, l]) => ({ nome, itens: l }));
}
