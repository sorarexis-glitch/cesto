// Testes das contas e da escolha de produtos.  Correr com:  npm run testar
import test from 'node:test';
import assert from 'node:assert/strict';
import { preparar, produtosDoItem, total, palavras } from '../docs/precos.js';

const p = (id, nome, preco, precoUnidade, categoria = 'Leites') =>
  ({ id, nome, marca: '', embalagem: '', preco, precoUnidade, unidade: 'l', categoria });
const lojas = preparar({ lojas: {
  continente: { produtos: [p('c8', 'Leite UHT Meio Gordo', 6.56, 0.82), p('c1', 'Leite UHT Meio Gordo', 0.86, 0.86), p('cc', 'Chocolate de Leite', 0.5, 0.5, 'Doces')] },
  pingodoce: { produtos: [p('p1', 'Leite UHT Meio Gordo', 0.85, 0.85)] },
} });
const item = (extra) => ({ id: 'x', nome: 'leite', quantidade: 2, riscado: false, ...extra });

test('plurais e acentos', () => assert.deepEqual(palavras('Maçãs e Pães'), ['maca', 'pao']));

test('compara embalagens do mesmo tamanho', () => {
  const r = produtosDoItem(lojas, item());
  assert.equal(r.continente.id, 'c1');
  assert.equal(r.pingodoce.id, 'p1');
});

test('respeita a escolha da família', () => {
  assert.equal(produtosDoItem(lojas, item({ escolhas: { continente: 'c8' } })).continente.id, 'c8');
});

test('faz bem as contas', () => {
  const lista = [item(), item({ id: 'y', riscado: true, preco_manual: 1.5 }), item({ id: 'z', nome: 'xpto' })];
  const mapa = new Map(lista.map((i) => [i.id, produtosDoItem(lojas, i)]));
  const t = total(lista, mapa, 'pingodoce');
  assert.equal(t.tudo.toFixed(2), '4.70');       // 2 x 0,85 + 2 x 1,50
  assert.equal(t.noCarrinho, 3);
  assert.equal(t.semPreco, 1);
});
