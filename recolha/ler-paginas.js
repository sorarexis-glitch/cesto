// ============================================================
// LER PÁGINAS
// Estas funções recebem o texto (HTML) de uma página do
// supermercado e devolvem a lista de produtos que lá estão.
// Não vão à internet: só "leem". Assim são fáceis de testar.
//
// Se um dia uma loja mudar o aspeto do site e os preços deixarem
// de aparecer, é quase de certeza AQUI que é preciso mexer.
// ============================================================

// Símbolos que os sites escrevem em código (ex.: "&ccedil;" = "ç")
const LETRAS = {
  amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ', euro: '€',
  ordm: 'º', ordf: 'ª', deg: '°', ccedil: 'ç', Ccedil: 'Ç', ntilde: 'ñ', Ntilde: 'Ñ',
  reg: '®', trade: '™', acute: '´', frac12: '½', rsquo: '’', lsquo: '‘', ndash: '–', mdash: '—',
};
// Acentos: "eacute" = e + acento agudo, e assim por diante
const ACENTOS = { acute: '\u0301', grave: '\u0300', circ: '\u0302', tilde: '\u0303', uml: '\u0308' };

// Transforma o texto codificado do site em texto normal
export function limparTexto(texto = '') {
  return texto
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&([a-zA-Z])(acute|grave|circ|tilde|uml);/g, (_, l, a) => (l + ACENTOS[a]).normalize('NFC'))
    .replace(/&(\w+);/g, (tudo, nome) => LETRAS[nome] ?? tudo)
    .replace(/<[^>]*>/g, ' ')      // tira as etiquetas HTML
    .replace(/[\u200b\u00a0]/g, ' ') // tira espaços invisíveis
    .replace(/\s+/g, ' ')
    .trim();
}

// "1.234,56" -> 1234.56
export function lerNumero(texto) {
  const limpo = String(texto).replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
  const n = parseFloat(limpo);
  return Number.isFinite(n) ? n : null;
}

// Procura "0,85 €/L" e devolve { valor: 0.85, unidade: 'l' }
// As unidades ficam todas iguais (l, kg, un, dose, m) para dar para comparar.
export function lerPrecoUnidade(texto) {
  const m = limparTexto(texto).match(/([\d.,]+)\s*€\s*\/\s*([a-zA-Zçãéúº]+)/);
  if (!m) return { valor: null, unidade: '' };
  let valor = lerNumero(m[1]);
  let unidade = m[2].toLowerCase();
  const iguais = { lt: 'l', ltr: 'l', litro: 'l', kgm: 'kg', und: 'un', uni: 'un', unid: 'un', ds: 'dose', dos: 'dose', mt: 'm' };
  unidade = iguais[unidade] ?? unidade;
  if (unidade.startsWith('doz') || unidade.startsWith('dúz')) { valor /= 12; unidade = 'un'; }
  if (unidade === 'cl') { valor *= 100; unidade = 'l'; }
  if (unidade === 'ml') { valor *= 1000; unidade = 'l'; }
  if (unidade === 'gr' || unidade === 'g') { valor *= 1000; unidade = 'kg'; }
  return { valor: valor === null ? null : Math.round(valor * 100) / 100, unidade };
}

// Quando a loja não diz o preço por litro/quilo, calculamos nós:
// 6,00 € por "6 x 1 lt" -> 1,00 €/l
export function calcularPrecoUnidade(preco, embalagem) {
  const m = embalagem.toLowerCase().match(/(?:(\d+)\s*x\s*)?([\d.,]+)\s*(kg|gr|g|lt|l|cl|ml|un|doses?)\b/);
  if (!m) return { valor: null, unidade: '' };
  const medidas = { kg: [1, 'kg'], gr: [0.001, 'kg'], g: [0.001, 'kg'], lt: [1, 'l'], l: [1, 'l'],
    cl: [0.01, 'l'], ml: [0.001, 'l'], un: [1, 'un'], dose: [1, 'dose'], doses: [1, 'dose'] };
  const [vezes, unidade] = medidas[m[3]];
  const total = (Number(m[1]) || 1) * lerNumero(m[2]) * vezes;
  return total > 0 ? { valor: Math.round((preco / total) * 100) / 100, unidade } : { valor: null, unidade: '' };
}

// Produtos vendidos a peso: a loja mostra o preço POR QUILO, não o que se paga.
//  - fruta e legumes: contamos 1 kg, que é fácil de comparar;
//  - o resto (carne, peixe, queijo): preço por quilo x peso habitual da peça.
export function acertarPeso(precoQuilo, embalagem, categoria) {
  const m = embalagem.toLowerCase().match(/([\d.,]+)\s*(kg|gr|g)\b/);
  const peso = m ? lerNumero(m[1]) * (m[2] === 'kg' ? 1 : 0.001) : 1;
  const base = { precoUnidade: precoQuilo, unidade: 'kg' };
  if (!(peso > 0) || /^(frutas|frutas e [a-z]+)(\/|$)/i.test(categoria)) return { ...base, preco: precoQuilo, embalagem: '1 kg, a peso' };
  return { ...base, preco: Math.round(precoQuilo * peso * 100) / 100, embalagem: `cerca de ${String(Math.round(peso * 1000) / 1000).replace('.', ',')} kg` };
}

// Apanha o primeiro pedaço de texto que corresponde a um padrão
const apanhar = (html, padrao) => html.match(padrao)?.[1] ?? '';

// --------------------- CONTINENTE ---------------------
export function lerContinente(html) {
  const produtos = [];
  // Cada produto começa com "data-product-tile-impression"
  for (const pedaco of html.split("data-product-tile-impression='").slice(1)) {
    try {
      const d = JSON.parse(pedaco.slice(0, pedaco.indexOf("'")).replace(/&quot;/g, '"'));
      if (!d.id || !(d.price > 0)) continue;
      const embalagem = limparTexto(apanhar(pedaco, /pwc-tile--quantity[^>]*>([\s\S]*?)<\/p>/)).replace(/^emb\.\s*/, '');
      let unidade = lerPrecoUnidade(apanhar(pedaco, /pwc-tile--price-secondary[^>]*>([\s\S]*?)<\/div>/));
      if (unidade.valor === null) unidade = calcularPrecoUnidade(d.price, embalagem);
      produtos.push({
        id: String(d.id),
        nome: limparTexto(d.name),
        marca: limparTexto(d.brand),
        embalagem,
        preco: d.price,
        precoUnidade: unidade.valor,
        unidade: unidade.unidade,
        // "Supermercado/Laticínios/Leites" -> tira a primeira palavra, que é sempre igual
        categoria: limparTexto(d.category).replace(/^Supermercado\//, ''),
        link: apanhar(pedaco, /href="([^"]*\/produto\/[^"]*)"/),
      });
      // O preço grande diz "€/kg"? Então é vendido a peso.
      const precoGrande = limparTexto(apanhar(pedaco, /pwc-tile--price-primary[^>]*>([\s\S]*?)<\/div>/));
      const p = produtos.at(-1);
      if (/€\s*\/\s*kg/i.test(precoGrande)) Object.assign(p, acertarPeso(d.price, embalagem, p.categoria));
    } catch { /* um produto mal escrito não pode estragar os outros */ }
  }
  return produtos;
}

// --------------------- PINGO DOCE ---------------------
export function lerPingoDoce(html) {
  const produtos = [];
  for (const pedaco of html.split('class="product-tile-pd"').slice(1)) {
    try {
      const d = JSON.parse(apanhar(pedaco, /data-gtm-info='([^']*)'/).replace(/&quot;/g, '"')).items[0];
      if (!d?.item_id || !(d.price > 0)) continue;
      // "1 L | 0,85 €/L" -> embalagem à esquerda, preço por litro à direita
      const medida = limparTexto(apanhar(pedaco, /class="product-unit"[^>]*>([\s\S]*?)<\/div>/));
      let unidade = lerPrecoUnidade(medida);
      if (unidade.valor === null) unidade = calcularPrecoUnidade(d.price, medida);
      const link = apanhar(pedaco, /product-tile-image-link" href="([^"]*)"/);
      produtos.push({
        id: String(d.item_id),
        nome: limparTexto(d.item_name),
        marca: limparTexto(d.item_brand),
        embalagem: medida.split('|')[0].trim(),
        preco: d.price,
        precoUnidade: unidade.valor,
        unidade: unidade.unidade,
        categoria: [d.item_category2, d.item_category].map(limparTexto).filter(Boolean).join('/'),
        link: link ? new URL(link, 'https://www.pingodoce.pt').href : '',
      });
      const precoGrande = limparTexto(apanhar(pedaco, /class="product-price[^"]*"[^>]*>([\s\S]*?)<\/div>/));
      const p = produtos.at(-1);
      if (/€\s*\/\s*kg/i.test(precoGrande)) Object.assign(p, acertarPeso(d.price, p.embalagem, p.categoria));
    } catch { /* idem */ }
  }
  return produtos;
}
