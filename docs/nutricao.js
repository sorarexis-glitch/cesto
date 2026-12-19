// ============================================================
// TABELA NUTRICIONAL (estimativa)
// Para cada ingrediente: energia (kcal), proteína, hidratos, gordura e
// fibra, em gramas por 100 g tal como se compra. São valores médios
// arredondados, por isso o resultado é uma ideia, não é o rótulo.
// O sal não se calcula: quase todas as receitas dizem "q.b.".
// ============================================================
import { semAcentos } from './ingredientes.js';

const TABELA = `
peito de frango 110 23 0 2 0
pernas de frango 125 13 0 8 0
asas de frango 130 12 0 9 0
frango 120 12 0 8 0
peru 110 23 0 2 0
pato 170 9 0 15 0
coelho 105 16 0 5 0
carne picada 215 19 0 15 0
hambúrguer 220 17 2 16 0
bife de vaca 150 21 0 7 0
carne para estufar 165 20 0 9 0
borrego 170 15 0 12 0
lombo de porco 140 21 0 6 0
costeletas de porco 150 16 0 9 0
entrecosto 190 11 0 16 0
carne de porco 200 18 0 14 0
bacon 330 14 1 30 0
presunto 230 28 0 13 0
fiambre 110 18 2 3 0
chouriço 380 22 2 32 0
morcela 350 13 12 28 1
farinheira 430 9 25 33 1
alheira 280 13 20 17 1
salsichas 260 12 3 22 0
bacalhau 85 19 0 1 0
salmão 200 20 0 13 0
atum em lata 180 25 0 9 0
codorniz 130 14 0 8 0
perdiz 130 20 0 5 0
rabo de boi 150 12 0 11 0
moelas 95 18 0 2 0
mortadela 290 14 3 25 0
atum fresco 140 24 0 5 0
peixe-espada 90 16 0 3 0
cação 100 19 0 2 0
peixe branco 65 13 0 1 0
enguias 170 13 0 13 0
truta 85 12 0 4 0
faneca 55 11 0 1 0
lavagante 45 10 0 1 0
vieiras 80 15 3 1 0
mistura de marisco 75 14 2 1 0
berbigão 60 11 2 1 0
natas vegetais 150 2 4 14 0
bulgur 345 12 65 2 12
rabanetes 15 1 2 0 1
chuchu 18 1 4 0 1
mandioca 150 1 36 0 2
tremoços 120 13 8 3 4
morangos 33 1 6 0 2
melancia 18 0 4 0 0
meloa 18 0 4 0 1
maracujá 45 1 6 0 5
figos 170 2 38 1 7
tâmaras 280 2 66 0 8
ameixas secas 240 2 56 0 7
alperces secos 240 3 53 0 7
coco ralado 660 7 7 65 16
avelãs 630 15 7 61 10
tamboril 70 15 0 1 0
pescada 80 17 0 1 0
dourada 55 10 0 2 0
robalo 55 10 0 2 0
sardinhas 100 12 0 6 0
carapau 75 12 0 3 0
anchovas 190 25 0 10 0
polvo 75 15 1 1 0
lulas 80 16 1 1 0
camarão 70 15 0 1 0
amêijoas 20 3 1 0 0
mexilhão 25 4 1 1 0
delícias do mar 95 8 13 1 0
ovos 130 11 1 9 0
leite 47 3 5 2 0
leite de coco 180 2 3 18 0
bebida vegetal 40 1 6 1 1
natas 200 3 4 19 0
manteiga 740 1 1 82 0
molho bechamel 105 3 9 6 0
queijo ralado 360 25 1 28 0
queijo mozzarella 260 19 2 19 0
queijo parmesão 400 34 1 29 0
queijo feta 270 15 1 22 0
queijo creme 240 6 4 22 0
requeijão 160 10 4 12 0
queijo de cabra 290 18 1 24 0
queijo fresco 170 12 3 12 0
iogurte natural 62 4 5 3 0
arroz 350 7 78 1 1
arroz carolino 350 7 78 1 1
arroz basmati 350 8 77 1 1
esparguete 355 12 72 2 3
massa 355 12 72 2 3
massa para lasanha 355 12 72 2 3
noodles 350 11 72 2 3
cuscuz 355 12 72 2 5
quinoa 365 14 60 6 7
massa folhada 390 6 35 25 2
massa de pizza 265 8 48 4 2
pão 265 9 50 3 3
pão ralado 370 12 72 4 4
tortilhas 305 8 50 8 3
broa 215 6 42 2 4
farinha de trigo 350 10 73 1 3
farinha de milho 355 8 75 2 5
amido de milho 360 0 88 0 1
aveia 370 13 59 7 10
batatas 70 2 15 0 2
batata-doce 75 1 17 0 3
batata palha 530 6 50 34 4
puré de batata 100 2 14 4 1
cebola 37 1 8 0 2
cebolinho 30 3 2 1 3
alho 120 5 25 0 2
alho-francês 25 1 4 0 2
tomate 20 1 3 0 1
tomate cherry 22 1 4 0 1
tomate pelado 22 1 4 0 1
polpa de tomate 32 1 6 0 1
concentrado de tomate 85 4 15 0 4
tomate seco 210 8 25 8 9
cenoura 35 1 7 0 3
rebentos de soja 30 3 4 0 2
pimento 25 1 4 0 2
curgete 17 1 2 0 1
beringela 22 1 3 0 3
abóbora 22 1 4 0 1
espinafres 22 3 1 0 2
brócolos 30 3 3 0 2
couve-flor 22 2 3 0 2
couve 28 2 4 0 3
alface 14 1 2 0 1
rúcula 25 3 2 1 2
agrião 18 2 1 0 2
pepino 13 1 2 0 1
nabo 24 1 4 0 2
beterraba 42 2 8 0 3
aipo 15 1 1 0 2
funcho 25 1 4 0 3
espargos 20 2 2 0 2
feijão-verde 30 2 4 0 3
ervilhas 75 5 10 0 5
favas 75 6 10 1 5
milho 85 3 15 1 2
cogumelos 25 3 2 0 1
feijão 110 8 17 1 7
grão-de-bico 130 8 19 2 7
lentilhas 340 24 52 1 11
tofu 125 13 2 7 1
azeitonas 150 1 2 15 3
alcaparras 25 2 2 1 3
abacate 115 1 1 11 5
limão 20 1 4 0 1
lima 20 1 4 0 1
laranja 33 1 7 0 2
maçã 48 0 11 0 2
pera 48 0 11 0 3
banana 60 1 14 0 1
manga 42 0 10 0 1
ananás 35 0 8 0 1
romã 42 1 9 1 2
kiwi 50 1 10 0 2
pêssego 35 1 8 0 1
uvas 68 1 16 0 1
coentros 25 2 2 1 3
salsa 35 3 5 1 3
hortelã 45 4 5 1 6
manjericão 25 3 2 1 2
gengibre 75 2 15 1 2
malagueta 35 2 6 0 2
caldo 200 10 18 10 0
vinho branco 20 0 1 0 0
vinho tinto 20 0 1 0 0
vinho do Porto 60 0 12 0 0
cerveja 20 0 3 0 0
brandy 30 0 0 0 0
chocolate 530 6 52 32 8
leite condensado 325 8 55 9 0
gorgonzola 355 21 1 30 0
pistácios 570 20 18 46 10
molho barbecue 165 1 39 1 1
mel 310 0 78 0 0
maionese 690 1 2 75 0
ketchup 105 1 25 0 1
mostarda 95 5 6 5 3
molho de soja 60 8 6 0 0
pesto 450 5 6 45 2
húmus 260 7 12 19 5
molho inglês 80 1 19 0 0
tahini 610 18 12 54 9
nozes 660 15 9 63 7
amêndoas 590 21 9 51 12
cajus 570 18 29 44 3
amendoins 590 25 14 48 8
pinhões 670 14 9 66 4
castanhas 170 2 37 1 5
azeite 900 0 0 100 0
óleo 900 0 0 100 0
vinagre 20 0 1 0 0
açúcar 400 0 100 0 0
fermento 100 5 20 0 0
`;
const VALORES = new Map(TABELA.trim().split('\n').map((l) => {
  const p = l.split(' ');
  return [p.slice(0, -5).join(' '), p.slice(-5).map(Number)];
}));
// Temperos que se usam às pitadas: contam zero. Conhecem-se, mas não pesam
const ZERO = new Set(['sal', 'pimenta', 'colorau', 'louro', 'orégãos', 'tomilho', 'alecrim', 'especiarias', 'água', 'molho picante']);
const GORDURAS = new Set(['azeite', 'óleo']);

export const NOMES = ['Energia', 'Proteína', 'Hidratos de carbono', 'Gordura', 'Fibra'];

// Devolve [kcal, proteína, hidratos, gordura, fibra] por pessoa, ou null quando não há dados que cheguem
export function nutricao(r) {
  if (r.soVideo || !r.ingredientes.length) return null;
  const soma = [0, 0, 0, 0, 0];
  let percebidas = 0, gordura = 0;
  for (const [linha, nome, gramas] of r.ingredientes) {
    if (ZERO.has(nome)) { percebidas++; continue; }
    const v = VALORES.get(nome);
    if (!v) continue;
    percebidas++;
    let g = gramas / r.pessoas;
    const t = semAcentos(linha);
    // Feijão e grão secos incham para mais do dobro; lentilhas de lata já têm água
    if (/^(feijão|grão-de-bico)$/.test(nome) && /\bsec[oa]s?\b|\bdried\b/.test(t)) g *= 2.4;
    if (nome === 'lentilhas' && /\blatas?\b|cozid|\btins?\b|\bcans?\b|cooked/.test(t)) g /= 3;
    if (nome === 'caldo' && gramas > 60) g /= 50; // caldo já feito é quase só água; os valores da tabela são do cubo
    // No óleo de fritar, quase tudo fica na frigideira: conta no máximo 15 g por pessoa
    if (GORDURAS.has(nome)) { g = Math.min(g, Math.max(0, 15 - gordura)); gordura += g; }
    v.forEach((x, i) => { soma[i] += (x * g) / 100; });
  }
  // Se muitas linhas não foram percebidas, ou o total é absurdo, é melhor não mostrar nada
  if (percebidas / r.ingredientes.length < 0.7 || soma[0] < 30 || soma[0] > 1600) return null;
  return soma;
}
export const temValor = (nome) => VALORES.has(nome) || ZERO.has(nome);
