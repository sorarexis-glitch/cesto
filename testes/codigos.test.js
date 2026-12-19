// Testes dos códigos de barras
import test from 'node:test';
import assert from 'node:assert/strict';
import { codigoValido, chave, mesmoNome, parecidos } from '../docs/codigos.js';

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
