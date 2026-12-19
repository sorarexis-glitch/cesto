// Testes: confirmam que a leitura das páginas continua certa.
// Correr com:  npm run testar
import test from 'node:test';
import assert from 'node:assert/strict';
import { limparTexto, lerNumero, lerPrecoUnidade, calcularPrecoUnidade, acertarPeso, lerContinente, lerPingoDoce } from '../recolha/ler-paginas.js';

test('texto e números', () => {
  assert.equal(limparTexto('Latic&iacute;nios &amp; A&ccedil;&uacute;car\u200b'), 'Laticínios & Açúcar');
  assert.equal(lerNumero('1.234,56'), 1234.56);
  assert.equal(lerNumero('0,85'), 0.85);
});

test('preço por unidade', () => {
  assert.deepEqual(lerPrecoUnidade('1 L | 0,85 €/L'), { valor: 0.85, unidade: 'l' });
  assert.deepEqual(lerPrecoUnidade('1,00&euro;/lt'), { valor: 1, unidade: 'l' });
  assert.deepEqual(calcularPrecoUnidade(6, '6 x 1 lt'), { valor: 1, unidade: 'l' });
  assert.deepEqual(calcularPrecoUnidade(2.44, '250 gr'), { valor: 9.76, unidade: 'kg' });
});

test('produto do Continente', () => {
  const html = `<div data-product-tile-impression='{&quot;name&quot;:&quot;Leite Mimosa&quot;,&quot;id&quot;:&quot;1&quot;,&quot;price&quot;:6,&quot;brand&quot;:&quot;Mimosa&quot;,&quot;category&quot;:&quot;Supermercado/Leites&quot;}'>
    <a href="https://www.continente.pt/produto/leite-1.html"></a><p class="pwc-tile--quantity"> emb. 6 x 1 lt </p>
    <div class="pwc-tile--price-secondary "> 1,00&euro;/lt </div>`;
  const [p] = lerContinente(html);
  assert.equal(p.preco, 6); assert.equal(p.precoUnidade, 1);
  assert.equal(p.embalagem, '6 x 1 lt'); assert.equal(p.categoria, 'Leites');
});

test('produto do Pingo Doce', () => {
  const html = `<div class="product-tile-pd" data-gtm-info='{&quot;items&quot;:[{&quot;item_id&quot;:&quot;2&quot;,&quot;item_name&quot;:&quot;Leite Magro&quot;,&quot;item_brand&quot;:&quot;Agros&quot;,&quot;item_category&quot;:&quot;Leite&quot;,&quot;price&quot;:0.99}]}'>
    <a class="product-tile-image-link" href="/home/produtos/leite-2.html"></a><div class="product-unit"> 1 L | 0,99 €/L </div>`;
  const [p] = lerPingoDoce(html);
  assert.equal(p.preco, 0.99); assert.equal(p.embalagem, '1 L');
  assert.equal(p.link, 'https://www.pingodoce.pt/home/produtos/leite-2.html');
});

test('produtos vendidos a peso', () => {
  // Salmão a 8,99 €/kg com 1,91 kg custa 17,17 €
  assert.deepEqual(acertarPeso(8.99, 'Quant. Mínima = 1,91 kg (1 un)', 'Peixaria/Salmão'),
    { precoUnidade: 8.99, unidade: 'kg', preco: 17.17, embalagem: 'cerca de 1,91 kg' });
  assert.deepEqual(acertarPeso(1.19, '0.2 Kg', 'Frutas e Vegetais/Fruta da Época'),
    { precoUnidade: 1.19, unidade: 'kg', preco: 1.19, embalagem: '1 kg, a peso' });
  const html = `<div class="product-tile-pd" data-gtm-info='{&quot;items&quot;:[{&quot;item_id&quot;:&quot;3&quot;,&quot;item_name&quot;:&quot;Frango&quot;,&quot;item_brand&quot;:&quot;&quot;,&quot;item_category&quot;:&quot;Talho&quot;,&quot;price&quot;:2.49}]}'>
    <div class="product-unit"> 1.5 Kg </div><div class="product-price "><span class="value" content="2.49"></span> 2,49 &euro;/Kg </div>`;
  assert.equal(lerPingoDoce(html)[0].preco, 3.74);
});
