// Testes dos nomes que o scan mostra
import test from 'node:test';
import assert from 'node:assert/strict';
import { arrumarNome } from '../recolha/arrumar-nome.js';

test('arruma os nomes das lojas', () => {
  for (const [nome, marca, certo] of [
    ['LEITE MIMOSA MEIO GORDO 1L', 'MIMOSA', ['Leite Mimosa Meio Gordo', 'Mimosa, 1l']],
    ['IOGURTE DE MORANGO DANONE 4X120G', 'DANONE', ['Iogurte de Morango Danone', 'Danone, 4x120g']],
    ['VINHO TINTO PORTAS DA HERDADE 0.75L', null, ['Vinho Tinto Portas da Herdade', '0.75l']],
    ['ATUM 3 MARIAS', '', ['Atum 3 Marias', '']]]) assert.deepEqual(arrumarNome(nome, marca), certo);
});
