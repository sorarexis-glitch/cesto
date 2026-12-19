// Testes dos códigos de barras
import test from 'node:test';
import { arrumar, corredor } from '../docs/corredores.js';
import assert from 'node:assert/strict';
import { codigoValido, chave, mesmoNome, obvio, parecidos, vizinhos } from '../docs/codigos.js';
import { custo, lojaDaFamilia, preparar, produtosDoItem } from '../docs/precos.js';

test('confirma o algarismo de controlo', () => {
  for (const c of ['5601312508007', '5449000000996', '96385074', '036000291452']) assert.ok(codigoValido(c), c);
  for (const c of ['5601312508008', '123', '', '560131250800x']) assert.ok(!codigoValido(c), c);
});
test('o mesmo queijo com pesos diferentes é o mesmo produto', () => {
  assert.equal(chave('2012345003450'), chave('2012345007892'));
  assert.equal(chave('036000291452'), '0036000291452');
});
test('encontra o artigo da lista', () => {
  const itens = ['chocolate', 'leite', 'arroz', 'detergente'].map((nome, id) => ({ id, nome }));
  assert.equal(parecidos('Leite Meio-Gordo', itens)[0].nome, 'leite');
  assert.equal(parecidos('Chocolate de leite', itens)[0].nome, 'chocolate');
  assert.deepEqual(parecidos('Atum em óleo', itens), []);
  assert.equal(parecidos('Skip Líquido Active', itens, new Map([[3, 'Skip Detergente Líquido Active']]))[0].nome, 'detergente');
  assert.ok(mesmoNome('Ovos', 'ovo') || mesmoNome('Maçãs', 'maçã'));
});
test('os preços escritos no Intermarché entram na comparação', () => {
  const inter = lojaDaFamilia('intermarche', { 5601: 'leite', 5602: 'arroz' }, { 5601: { preco: 0.8, quando: '2026-12-19' } });
  const lojas = { ...preparar({ lojas: { continente: { atualizado: '2026-12-19', produtos: [
    { id: '1', nome: 'Leite UHT Meio Gordo', marca: '', embalagem: '1 lt', preco: 1, precoUnidade: 1, unidade: 'l', categoria: 'Leite' }] } } }), intermarche: inter };
  const leite = { nome: 'leite', quantidade: 2, escolhas: { intermarche: '5601' } };
  const p = produtosDoItem(lojas, leite);
  assert.equal(custo(leite, p, 'intermarche').valor, 1.6);
  assert.equal(custo(leite, p, 'continente').valor, 2);
  assert.equal(custo(leite, p, 'misto').valor, 1.6);
  assert.equal(inter.produtos.length, 1); // o arroz ainda não tem preço
  assert.equal(lojaDaFamilia('intermarche', {}, {}), null);
});
test('só risca sem perguntar quando é óbvio', () => {
  const itens = ['leite', 'arroz', 'queijo'].map((nome, id) => ({ id, nome }));
  assert.equal(obvio('Leite Meio-Gordo', itens)?.nome, 'leite');
  assert.equal(obvio('Arroz Agulha', itens)?.nome, 'arroz');
  for (const n of ['Leite de coco', 'Chocolate de leite', 'Bolacha Maria', '']) assert.equal(obvio(n, itens), null, n);
  assert.equal(obvio('Leite Magro', [...itens, { id: 9, nome: 'leite magro' }]), null); // dois possíveis: pergunta
});

test('arruma a lista por corredores', () => {
  for (const [c, certo] of [['Frutas e Vegetais/Cogumelos', 'Frutas e legumes'], ['Porco', 'Talho'], ['Peixaria/Marisco Congelado', 'Congelados'], ['Mercearia/Leite Condensado e de Coco', 'Mercearia'],
    ['Bebidas de Cereais', 'Mercearia'], ['Bebidas e Garrafeira/Vinhos', 'Bebidas'], ['Leite e Bebidas Vegetais/Leite Magro', 'Leite, ovos e iogurtes'], ['Bebé e Criança/Fraldas T3-T4', 'Bebé'], [undefined, 'Outros']]) assert.equal(corredor(c), certo, c);
  const itens = [{ id: 1, nome: 'detergente' }, { id: 2, nome: 'xpto' }, { id: 3, nome: 'maçã' }];
  const produtos = new Map([[1, { a: { categoria: 'Limpeza/Roupa' } }], [3, { a: { categoria: '' }, b: { categoria: 'Frutas e Legumes/Frutas' } }]]);
  assert.deepEqual(arrumar(itens, produtos).map((g) => g.nome), ['Frutas e legumes', 'Limpeza e casa', 'Outros']);
});

test('para um código desconhecido, sugere os da mesma empresa', () => {
  const a = { 5601165006255: ['Molho de Alho', 'Calvé'], 5601165006279: ['Molho Cocktail', 'Calvé'], 5449000000996: ['Coca-Cola', ''] };
  const b = { 5601165000000: ['molho de alho', ''], 5601165009999: ['Maionese', 'Calvé'] };
  assert.deepEqual(vizinhos('5601165006262', [a, b]).map((x) => x.nome), ['Molho de Alho', 'Molho Cocktail', 'Maionese']);
  assert.deepEqual(vizinhos('2012345', [a]), []);
});
