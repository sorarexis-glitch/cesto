// Teste a sério da partilha, contra a base de dados verdadeira.
// Simula 3 telemóveis: Ana e Rui (mesma família) e um estranho.
// Correr à mão:  node testes/partilha.mjs   (cria uma família "Teste automático")
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { SUPABASE_URL, SUPABASE_CHAVE } from '../docs/config.js';

// A biblioteca do browser, aberta aqui no Node
const modulo = { exports: {} };
new Function('module', 'exports', 'require', readFileSync(new URL('../docs/vendor/supabase.js', import.meta.url), 'utf8') + '\n;module.exports = typeof supabase !== "undefined" ? supabase : module.exports;')(modulo, modulo.exports, createRequire(import.meta.url));
const telemovel = async () => {
  const c = modulo.exports.createClient(SUPABASE_URL, SUPABASE_CHAVE, { auth: { persistSession: false } });
  const { error } = await c.auth.signInAnonymously();
  assert.equal(error, null);
  return c;
};
const certo = ({ data, error }) => { assert.equal(error, null, error?.message); return data; };
const passou = (t) => console.log('✔', t);

const [ana, rui, estranho] = [await telemovel(), await telemovel(), await telemovel()];
passou('três telemóveis com sessão');

const familia = certo(await ana.rpc('criar_familia', { nome_familia: 'Teste automático', nome_pessoa: 'Ana' }));
assert.match(familia.codigo, /^[A-Z2-9]{10}$/);
const mesma = certo(await rui.rpc('entrar_familia', { codigo_familia: familia.codigo.toLowerCase().replace(/(.{5})/, '$1-'), nome_pessoa: 'Rui' }));
assert.equal(mesma.id, familia.id);
passou('a Ana criou a família e o Rui entrou com o código');

// O Rui fica à escuta
const recebidos = [];
await new Promise((sim, nao) => {
  const t = { schema: 'public', table: 'itens' };
  rui.channel('lista')
    .on('postgres_changes', { ...t, event: 'INSERT', filter: `familia_id=eq.${familia.id}` }, (m) => recebidos.push(['novo', m.new.nome]))
    .on('postgres_changes', { ...t, event: 'UPDATE', filter: `familia_id=eq.${familia.id}` }, (m) => recebidos.push(['riscado', m.new.riscado_por]))
    .on('postgres_changes', { ...t, event: 'DELETE' }, () => recebidos.push(['apagado']))
    .subscribe((s, e) => { if (s === 'SUBSCRIBED') setTimeout(sim, 3000); else if (s !== 'CLOSED') nao(new Error(`${s} ${e?.message ?? ''}`)); });
});
const esperar = async (n) => { const t = Date.now(); while (recebidos.length < n && Date.now() - t < 10000) await new Promise((r) => setTimeout(r, 50)); assert.ok(recebidos.length >= n, 'o aviso não chegou: ' + JSON.stringify(recebidos)); return Date.now() - t; };

const id = crypto.randomUUID();
certo(await ana.from('itens').insert({ id, familia_id: familia.id, nome: 'leite' }));
console.log('  demorou', await esperar(1), 'ms');
certo(await ana.from('itens').update({ riscado: true, riscado_por: 'Ana' }).eq('id', id));
await esperar(2);
assert.deepEqual(recebidos, [['novo', 'leite'], ['riscado', 'Ana']]);
passou('o Rui viu logo o leite novo e riscado pela Ana');

// O plano semanal também é de toda a família
const planos = [];
await new Promise((sim, nao) => rui.channel('plano')
  .on('postgres_changes', { schema: 'public', table: 'familias', event: 'UPDATE', filter: `id=eq.${familia.id}` }, (m) => planos.push(m.new.plano))
  .subscribe((s, e) => { if (s === 'SUBSCRIBED') setTimeout(sim, 3000); else if (s !== 'CLOSED') nao(new Error(`${s} ${e?.message ?? ''}`)); }));
certo(await ana.from('familias').update({ plano: { refeicoes: ['https://exemplo.pt/1'] } }).eq('id', familia.id));
for (let i = 0; i < 100 && !planos.length; i++) await new Promise((r) => setTimeout(r, 100));
assert.deepEqual(planos, [{ refeicoes: ['https://exemplo.pt/1'] }]);
assert.equal(certo(await estranho.from('familias').update({ plano: {} }).eq('id', familia.id).select()).length, 0);
certo(await ana.from('itens').update({ gramas: 600 }).eq('id', id));
passou('o Rui viu logo o plano da Ana');

// O código de barras que a Ana ensinou também serve ao Rui
certo(await ana.from('codigos').upsert({ familia_id: familia.id, codigo: '5601312508007', nome: 'leite' }));
certo(await ana.from('codigos').upsert({ familia_id: familia.id, codigo: '5601312508007', nome: 'leite meio gordo' }));
certo(await ana.from('codigos').upsert({ familia_id: familia.id, codigo: '5601312508007', nome: 'leite meio gordo', preco_intermarche: 0.89, preco_em: '2026-12-19' }));
assert.deepEqual(certo(await rui.from('codigos').select('nome, preco_intermarche')), [{ nome: 'leite meio gordo', preco_intermarche: 0.89 }]);
assert.ok((await estranho.from('codigos').upsert({ familia_id: familia.id, codigo: '5601312508007', nome: 'x' })).error);
passou('códigos de barras partilhados');

// O estranho não vê nem mexe em nada
for (const tabela of ['familias', 'membros', 'itens', 'codigos']) assert.equal(certo(await estranho.from(tabela).select('*')).length, 0);
assert.ok((await estranho.from('itens').insert({ familia_id: familia.id, nome: 'intruso' })).error);
assert.equal(certo(await estranho.from('itens').update({ nome: 'x' }).eq('id', id).select()).length, 0);
assert.equal(certo(await estranho.from('itens').delete().eq('id', id).select()).length, 0);
assert.ok((await estranho.rpc('entrar_familia', { codigo_familia: 'AAAAAAAAAA', nome_pessoa: 'X' })).error);
assert.ok((await estranho.from('membros').insert({ familia_id: familia.id, user_id: crypto.randomUUID(), nome: 'X' })).error);
assert.ok((await ana.from('familias').update({ codigo: 'ABC' }).eq('id', familia.id)).error);
const semSessao = modulo.exports.createClient(SUPABASE_URL, SUPABASE_CHAVE, { auth: { persistSession: false } });
assert.ok((await semSessao.from('itens').select('*')).error);
passou('um estranho não vê, não mexe e não entra');

certo(await ana.from('familias').update({ loja_favorita: 'pingodoce' }).eq('id', familia.id));
assert.equal(certo(await rui.from('familias').select('loja_favorita').single()).loja_favorita, 'pingodoce');
certo(await ana.from('itens').delete().eq('id', id));
await esperar(3);
passou('favorito partilhado e artigo apagado nos dois');
process.exit(0);
