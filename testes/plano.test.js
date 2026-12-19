// Testes do plano semanal: ler ingredientes, fazer as contas e respeitar os pedidos da família
import test from 'node:test';
import assert from 'node:assert/strict';
import { escalar, lerIngrediente } from '../docs/ingredientes.js';
import { preparar as prepararPrecos, quantas, custo, produtosDoItem } from '../docs/precos.js';
import { PREFERENCIAS, filtrar, cabaz, gerar, lugares, colocar, sugerir, tirar } from '../docs/plano.js';
import { nutricao } from '../docs/nutricao.js';
import { aprender, cabem, codigoDe, juntarVoto } from '../docs/gostos.js';
import { preparar, lerGuardadas } from '../recolha/preparar-receitas.js';
import { lerReceita, lerTempo } from '../recolha/ler-receitas.js';

const produto = (id, nome, embalagem, preco, precoUnidade, unidade, categoria = 'Mercearia') =>
  ({ id, nome, marca: '', embalagem, preco, precoUnidade, unidade, categoria });
const lojas = prepararPrecos({ lojas: {
  continente: { atualizado: '2026-12-19', produtos: [
    produto('1', 'Arroz Agulha', '1 kg', 1, 1, 'kg'), produto('2', 'Cebola', '1 kg, a peso', 2, 2, 'kg'),
    produto('3', 'Peito de Frango', 'cerca de 0,5 kg', 3, 6, 'kg'), produto('4', 'Ovos Classe M', '6 un', 1.8, 0.3, 'un'),
    produto('5', 'Feijão Cozido', '0,4 kg', 0.8, 2, 'kg'), produto('6', 'Medalhões Pescada', '0,4 kg', 4, 10, 'kg')] },
  pingodoce: { atualizado: '2026-12-19', produtos: [
    produto('a', 'Arroz Agulha', '1 kg', 0.9, 0.9, 'kg'), produto('b', 'Cebola', '1 kg, a peso', 1.5, 1.5, 'kg')] },
} });
const receita = (n, ...ingredientes) => preparar(`https://exemplo.pt/${n}`, { fonte: 'Teste', titulo: `Prato ${n}`, pessoas: 4, minutos: 30, aparelhos: [], ingredientes });

test('percebe quantidades em português e inglês', () => {
  for (const [linha, nome, gramas] of [
    ['500 g de peito de frango', 'peito de frango', 500], ['2 cebolas médias', 'cebola', 260], ['1½ kg de batatas', 'batatas', 1500],
    ['3 dentes de alho', 'alho', 15], ['2 x 400g cans chickpeas', 'grão-de-bico', 800], ['3 dl de leite de coco', 'leite de coco', 300],
    ['1 c. sopa de azeite', 'azeite', 15], ['2 red peppers, sliced', 'pimento', 340], ['1 polvo com 2 kg', 'polvo', 2000],
    ['2-3 cenouras', 'cenoura', 225], ['Sal q.b.', 'sal', 5]]) {
    const r = lerIngrediente(linha);
    assert.deepEqual([r?.nome, r?.gramas], [nome, gramas], linha);
  }
  assert.equal(lerIngrediente('1 xyz desconhecido'), null);
});

test('lê a ficha da receita e não guarda o modo de preparação', () => {
  const html = `<head><script type="application/ld+json">{"@type":"Recipe","name":"Arroz de frango","recipeYield":"4 pessoas","totalTime":"PT1H10M",
    "recipeIngredient":["300 g de arroz","1 cebola","500 g de frango"],"recipeInstructions":"SEGREDO: leve ao forno"}</script></head><body><p>Leve ao forno 20 min</p></body>`;
  const r = lerReceita(html);
  assert.equal(r.titulo, 'Arroz de frango'); assert.equal(r.pessoas, 4); assert.equal(r.minutos, 70);
  assert.deepEqual(r.aparelhos, ['forno']);
  assert.ok(!JSON.stringify(r).includes('SEGREDO'));
  assert.equal(lerTempo('PT45M'), 45);
});

test('conta embalagens inteiras, e fruta e legumes à medida', () => {
  const [arroz, cebola, , ovos] = lojas.continente.produtos;
  assert.equal(quantas(arroz, 300), 1); assert.equal(quantas(arroz, 2300), 3);
  assert.equal(quantas(cebola, 260), 0.3); assert.equal(quantas(ovos, 480), 2); // 8 ovos = 2 caixas de 6
  const item = { nome: 'cebola', quantidade: 1, gramas: 1000 };
  assert.equal(custo(item, produtosDoItem(lojas, item), 'misto').valor, 1.5);
});

test('o mesmo pacote de arroz serve para duas receitas', () => {
  const a = receita(1, '300 g de arroz', '2 cebolas', '500 g de peito de frango');
  const b = receita(2, '300 g de arroz', '2 cebolas', '4 ovos', '1 c. sopa de azeite');
  const c = cabaz(lojas, 'continente', [a, b], 4);
  assert.equal(c.compras.find((x) => x.nome === 'arroz').preco, 1);
  assert.deepEqual(c.despensa.map((x) => x.nome), ['azeite']);
});

test('respeita o que a família não come e os aparelhos que tem', () => {
  const frango = receita(1, '300 g de arroz', '2 cebolas', '500 g de peito de frango');
  const peixe = receita(2, '300 g de arroz', '2 cebolas', '4 lombos de pescada', 'fresh coriander');
  const forno = { ...receita(3, '300 g de arroz', '2 cebolas', '4 ovos'), aparelhos: ['forno'] };
  const todas = [frango, peixe, forno];
  const com = (p) => filtrar(todas, { ...PREFERENCIAS, ...p }).map((r) => r.titulo);
  assert.deepEqual(com({ evitar: ['peixe'] }), ['Prato 1', 'Prato 3']);
  assert.deepEqual(com({ naoGosto: 'coentros' }), ['Prato 1', 'Prato 3']); // também apanha "coriander"
  assert.deepEqual(com({ aparelhos: [] }), ['Prato 1', 'Prato 2']);
});

// Receitas a fingir para os testes do plano
const comTipo = (n, tipo, ...ing) => ({ ...receita(n, ...ing), tipo, foto: 'x.jpg' });
const variadas = [
  ...[1, 2, 3].map((n) => comTipo(n, 'prato', '300 g de arroz', `${n} cebolas`, '500 g de peito de frango')),
  ...[4, 5, 6].map((n) => comTipo(n, 'prato', '300 g de arroz', '2 cebolas', `${n} ovos`)),
  ...[7, 8].map((n) => comTipo(n, 'principal', '2 cebolas', '800 g de peito de frango', '1 tomate')),
  ...[10, 11].map((n) => comTipo(n, 'acompanhamento', '400 g de arroz', '2 cebolas', 'sal')),
  ...[20, 21, 22, 23].map((n) => comTipo(n, 'sopa', '2 cebolas', '400 g de feijão', '2 cenouras')),
  ...[30, 31, 32].map((n) => comTipo(n, 'sobremesa', '4 ovos', '1 dl de leite', '3 bananas')),
];

test('gera um plano por dias, sem repetir e dentro do orçamento', () => {
  const prefs = { ...PREFERENCIAS, refeicoes: 5, orcamento: 60, partes: ['sopa', 'prato', 'sobremesa'] };
  for (let vez = 0; vez < 20; vez++) {
    const { itens, total, faltam } = gerar(variadas, prefs, lojas);
    assert.equal(faltam, 0);
    assert.equal(new Set(itens.map((x) => x.r.link)).size, itens.length);
    assert.ok(total <= 60);
    assert.deepEqual(itens.filter((x) => x.parte === 'sopa').map((x) => x.dia), [0, 2, 4]); // dia sim, dia não
    assert.deepEqual(itens.filter((x) => x.parte === 'sobremesa').map((x) => x.dia), [1, 3]);
    // só carne leva acompanhamento; prato completo não
    for (const x of itens.filter((y) => y.parte === 'prato')) {
      assert.equal(itens.some((a) => a.parte === 'acompanhamento' && a.dia === x.dia), x.r.tipo === 'principal');
    }
  }
  assert.equal(gerar(variadas, { ...prefs, naoGosto: 'cebola, banana' }, lojas), null);
});

test('só preenche as partes pedidas', () => {
  assert.deepEqual([...new Set(lugares({ ...PREFERENCIAS, refeicoes: 14, partes: ['prato'] }).map((l) => l.parte))], ['prato']);
  const l = lugares({ ...PREFERENCIAS, refeicoes: 14, partes: ['sopa', 'entrada', 'prato', 'sobremesa'] });
  assert.equal(Math.max(...l.map((x) => x.dia)), 6);
  assert.equal(l.filter((x) => x.parte === 'prato').length, 14);
  assert.ok(!l.some((x) => x.parte === 'entrada' && l.some((y) => y.parte === 'sopa' && y.dia === x.dia)));
});

test('trocar um prato acerta o acompanhamento', () => {
  const prefs = { ...PREFERENCIAS, refeicoes: 2, partes: ['prato'] };
  const lugar = { parte: 'prato', dia: 0, hora: 0 };
  let itens = colocar(variadas, [], lugar, variadas.find((r) => r.tipo === 'principal'), prefs, lojas, 'continente');
  assert.deepEqual(itens.map((x) => x.parte), ['prato', 'acompanhamento']);
  itens = colocar(variadas, itens, lugar, variadas[0], prefs, lojas, 'continente');
  assert.deepEqual(itens.map((x) => x.parte), ['prato']);
  assert.notEqual(sugerir(variadas, itens, lugar, prefs, lojas, 'continente').link, variadas[0].link);
  assert.deepEqual(tirar(itens, lugar), []);
});

test('reconhece comida vegan e na dúvida diz que não', () => {
  const veg = (...i) => Boolean(receita('v', ...i).vegan);
  const base = ['300 g de arroz', '2 cenouras', '400 g de feijão manteiga'];
  assert.equal(veg(...base, '200 ml de leite de coco'), true);
  assert.equal(veg(...base, '1 colher de mel'), false);
  assert.equal(veg(...base, '1 cubo de caldo de galinha'), false);
  assert.equal(veg(...base, '1 xpto desconhecido'), false);
  assert.equal(veg(...base, '2 ovos'), false);
  assert.equal(filtrar([receita('a', ...base), receita('b', ...base, '2 ovos')], { ...PREFERENCIAS, vegan: true }).length, 1);
});

test('reconhece peixes que antes passavam por carne', () => {
  for (const l of ['4 dogfish steaks', '4 bifes de atum', '1 kg de pargo', '2 salmon steaks']) {
    assert.ok(receita('p', l, '300 g de arroz', '1 cebola').marcas.includes('peixe'), l);
    assert.ok(!receita('p', l, '300 g de arroz', '1 cebola').marcas.includes('carne'), l);
  }
});

test('calcula a tabela nutricional por pessoa', () => {
  const [kcal, prot, hid] = nutricao(receita('n', '400 g de arroz', '400 g de peito de frango', '1 dl de azeite', 'sal q.b.'));
  assert.equal(Math.round(kcal), 350 + 110 + 135); // 100 g de arroz, 100 g de frango e 15 g de azeite (o máximo)
  assert.equal(Math.round(prot), 30); assert.equal(Math.round(hid), 78);
  assert.equal(nutricao({ soVideo: true, ingredientes: [], pessoas: 4 }), null);
});

test('aumenta as quantidades da receita', () => {
  for (const [linha, fator, certo] of [
    ['500 g de arroz', 1.5, '750 g de arroz'], ['1 cebola', 1.5, '1 ½ cebola'], ['½ copo de vinho', 2, '1 copo de vinho'],
    ['1 1/2 colher de azeite', 2, '3 colher de azeite'], ['1,5 kg de batatas', 1.5, '2,25 kg de batatas'], ['2-3 cenouras', 2, '4-6 cenouras'],
    ['Sal q.b.', 2, 'Sal q.b.'], ['uma lata de atum', 2, '2 lata de atum'], ['Manteiga 50g', 2, 'Manteiga 100g'],
    ['1 kg (2 1/4 pounds) potatoes', 2, '2 kg potatoes'], ['2 x 400g cans beans', 1.5, '3 x 400g cans beans'],
    ['1½ tsp salt', 2, '3 tsp salt'], ['300 g de frango', 1, '300 g de frango'], ['3 ovos', 0.5, '1 ½ ovos'],
    ['½ cup (114g) butter', 0.5, '¼ cup (57g) butter'], ['Carne picada (600g)', 2, 'Carne picada (1200g)'], ['2 latas (400g) de grão', 2, '4 latas (400g) de grão']]) assert.equal(escalar(linha, fator), certo);
});

test('lê as receitas guardadas no TikTok e no Instagram', () => {
  const [a, b, c] = lerGuardadas('# comentário\nAAA | Arroz de frango | 4 | forno | 300 g de arroz; 500 g de frango; 1 cebola\nBBB | Bolo rápido | 8 | | 200 g de farinha; 3 ovos; 100 g de açúcar\nCCC | Só no vídeo', 'Instagram', 'https://www.instagram.com/p/').map(([l, r]) => preparar(l, r));
  assert.equal(a.link, 'https://www.instagram.com/p/AAA/'); assert.equal(a.tipo, 'prato'); assert.deepEqual(a.aparelhos, ['forno']);
  assert.equal(b.tipo, 'outro'); // os doces aparecem nas receitas, mas não entram no plano
  assert.equal(c.soVideo, true); assert.equal(c.vegan, undefined);
  // quem evita alguma coisa não vê receitas em que não se sabe o que levam
  assert.equal(filtrar([c], { ...PREFERENCIAS, evitar: ['marisco'] }).length, 0);
  assert.equal(filtrar([c], PREFERENCIAS).length, 1);
});

test('guarda, muda e tira votos sem mexer nos dos outros', () => {
  const [a] = variadas, c = codigoDe(a.link);
  let g = juntarVoto(undefined, 'Ana', c, 1);
  g = juntarVoto(g, 'Rui', c, -1);
  assert.deepEqual(aprender(variadas, g).de(a), { sim: ['Ana'], nao: ['Rui'] });
  assert.equal(aprender(variadas, g).recusada(a), true); // empate: não se escolhe sozinha
  g = juntarVoto(g, 'Rui', c, 1);
  assert.deepEqual(aprender(variadas, g).de(a), { sim: ['Ana', 'Rui'], nao: [] });
  g = juntarVoto(g, 'Ana', c, 0);
  assert.deepEqual(aprender(variadas, g).de(a), { sim: ['Rui'], nao: [] });
  let muitos = {};
  for (let i = 0; i < 1500; i++) muitos = juntarVoto(muitos, 'Ana', codigoDe('https://x.pt/' + i), 1);
  assert.equal(cabem(muitos), true);
  assert.equal(new Set(muitos.Ana.s.split(' ')).size, 1500);
});

test('o plano nunca escolhe sozinho uma receita com 👎 e aprende com os ingredientes', () => {
  const sopas = variadas.filter((r) => r.tipo === 'sopa');
  const prefs = { ...PREFERENCIAS, refeicoes: 1, partes: ['sopa'] };
  let g = juntarVoto({}, 'Ana', codigoDe(sopas[0].link), -1);
  const vezes = (gostos) => {
    const conta = {};
    for (let i = 0; i < 400; i++) { const t = gerar(variadas, { ...prefs, gosto: aprender(variadas, gostos) }, lojas).itens[0].r.titulo; conta[t] = (conta[t] ?? 0) + 1; }
    return conta;
  };
  assert.equal(vezes(g)[sopas[0].titulo], undefined);
  // quem já gostou de receitas com feijão vê mais receitas com feijão
  const muitas = Array.from({ length: 12 }, (_, i) => comTipo(100 + i, 'prato', i % 2 ? '400 g de grão' : '400 g de bacalhau', '2 cebolas', '300 g de arroz'));
  g = {};
  for (const i of [1, 3, 5]) g = juntarVoto(g, 'Ana', codigoDe(muitas[i].link), 1);
  const gosto = aprender(muitas, g);
  assert.ok(gosto.peso(muitas[7]) > gosto.peso(muitas[6]));
  assert.equal(aprender(muitas, {}).peso(muitas[7]), 1);
});
