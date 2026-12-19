// ============================================================
// DICIONÁRIO DE INGREDIENTES
// Ensina a app a perceber linhas de receitas, em português e inglês.
//
// Cada linha da tabela tem 5 partes, separadas por "|":
//   nome | o que procurar no supermercado (";" separa planos B) | como aparece nas receitas
//        | quanto pesa 1 unidade (gramas)  | marcas
// Nas receitas, "/" separa as várias maneiras de escrever (sem acentos).
// Marcas: despensa = coisas que quase todas as casas têm (não contam no preço)
//         carne, porco, peixe, marisco, ovo, leite, gluten, frutos = para evitar
// ============================================================
const TABELA = `
peito de frango|peito frango|peitos? de frango/bifes? de frango/bifinhos de frango/chicken breasts?/peitos? de galinha|150|carne
pernas de frango|coxas frango;pernas frango|(pernas?|coxas?|perninhas?) de (frango|galinha)/chicken (thighs?|legs?|drumsticks?)|150|carne
asas de frango|asas frango|asas? de frango/asinhas de frango/chicken wings?|80|carne
frango|frango inteiro|frangos?/galinha/frango do campo/chicken|1300|carne
peru|bifes peru|(bifes?|bifinhos|peito)( de)? peru/peru/turkey( breast| mince)?|150|carne
pato|pato|pato/(peito|pernas?) de pato/duck|1800|carne
coelho|coelho|coelho/lebre/rabbit|1200|carne
carne picada|carne picada novilho;carne picada|carne picada/carne moida/carne de vaca picada/novilho picado/(beef|lamb|pork|steak)? ?mince( beef)?/minced? (beef|meat|lamb|pork)/ground beef|400|carne
hambúrguer|hambúrguer bovino;hambúrguer|hamburgue?r(es)?/burgers?|120|carne
bife de vaca|bifes novilho;bife novilho|bifes?( de vaca| de novilho| da vazia)?/bifinhos( de vaca)?/(sirloin|rump|fillet)? ?steaks?/lombo de (vaca|novilho|angus)( nacional)?/picanha/filet mignons?|150|carne
carne para estufar|novilho estufar;vitela estufar;jardineira novilho|javali/ossobucos?/carne mendinha/brisket/ganso redondo/carne de cozer/fraldinha/alcatra/costela de vaca/short ribs?/carne em tiras/bochechas de vaca/beef cheeks?/carne (de vaca|de novilho|para estufar|para guisar)/novilho/vaca/vitela/acem/chambao/(stewing|braising)? ?(beef|veal)( shin| brisket)?|500|carne
borrego|borrego|borrego/cabrito/costeletas de borrego/lamb( shoulder| leg| chops?)?|500|carne
codorniz|codornizes frescas;codornizes congeladas|codorniz(es)?( recheadas?)?/quails?|200|carne
perdiz|perdiz congelada|perdiz(es)?/partridge|300|carne
rabo de boi|rabo novilho;rabo bovino|rabo de boi/oxtail|400|carne
moelas|moelas frango;moela frango|moelas?/gizzards?|30|carne
lombo de porco|lombo porco|file mignon suino/pork fillet/lombos? de porco/lombinhos? de porco/pork (loin|tenderloin|fillet)|600|carne porco
costeletas de porco|costeletas porco|costeletas?( de porco)?/pork chops?|150|carne porco
entrecosto|entrecosto porco|entrecosto/piano de porco/pork ribs?/(spare)?ribs|800|carne porco
carne de porco|bifanas porco|carne de porco/chispe/orelha( de porco| fumada)?/pig.?s ear/febras/bifanas/entremeadas?/cachaco/rojoes/toucinho/barriga de porco/porco/pork( shoulder| belly)?|500|carne porco
bacon|bacon fatiado|bacon/toucinho fumado/pancetta/lardons|20|carne porco
presunto|presunto fatiado|presunto/persunto/prosciutto/parma ham/serrano ham|15|carne porco
fiambre|fiambre fatiado|fiambre/ham/spam|20|carne porco
mortadela|mortadela|mortadela|20|carne porco
chouriço|chouriço carne|linguicas?/paio/misto de enchidos/chouricao/chourica( fumada)?/salpicao/chourico( de carne)?/chouricos?/chorizo/linguica|150|carne porco
morcela|morcela|morcela|150|carne porco
farinheira|farinheira|farinheira|180|carne porco
alheira|alheira|alheiras?|180|carne
salsichas|salsichas lata|salsichas?( frescas)?/sausages?|50|carne porco
bacalhau|bacalhau desfiado|bacalhau( demolhado| desfiado)?/(postas?|lombos?) de bacalhau/salt(ed)? cod/(desalted )?cod( fillets?| loins?)?|200|peixe
salmão|lombos salmão|salmao( fumado)?/(lombos?|postas?|filetes?) de salmao/(smoked )?salmon( fillets?| steaks?)?|150|peixe
atum em lata|atum óleo|(latas? de )?atum( em lata| em oleo| em azeite| ao natural)?/(tinned |canned )?tuna|85|peixe
atum fresco|bifes atum;atum fresco|(bom )?(bifes?|lombos?|postas?)( de)? atum( fresco)?/atum (fresco|em bife)/tuna steaks?|150|peixe
peixe-espada|peixe espada|(filetes? de )?peixe[- ]espada( preto)?/swordfish( steaks?)?|200|peixe
cação|cação;tintureira|(postas? de )cacao/pata roxa/dogfish( steaks?)?|200|peixe
peixe branco|corvina;pescada|corvinas?/pargos?/(posta de )?perca/garoupas?/chernes?/(filetes de )?badejo/pregado/raia/safio/linguados?/(grouper|croaker|ling fish|snapper|wreckfish)( steaks?)?|250|peixe
enguias|enguia|enguias?/eels?|200|peixe
truta|truta fresca;truta salmonada|trutas?/trout|200|peixe
faneca|faneca|fanecas?|100|peixe
tamboril|tamboril|tamboril/monkfish|300|peixe
pescada|medalhões pescada;pescada|(postas?|filetes?|medalhoes|lombos?) de (pescada|peixe)/pescada/maruca/haddock( fillets?)?/hake( steaks?| fillets?)?/white fish( fillets?)?/fish( fillets?| steaks?)?/peixes?|150|peixe
dourada|dourada|douradas?/sea bream|400|peixe
robalo|robalo|robalos?/(sea ?)bass|400|peixe
sardinhas|sardinha|sardinhas?/sardines?|80|peixe
carapau|carapau|carapaus?/jaquinzinhos?/mackerel/cavala|100|peixe
anchovas|anchovas|anchovas?/anchov(y|ies)( fillets?)?|5|peixe
polvo|polvo fresco;polvo congelado;polvo|polvo/octopus|1500|marisco
lulas|lulas;pota|lulas?/potas?/chocos?/squid/cuttlefish|150|marisco
camarão|camarão vannamei congelado;miolo camarão|camaro?(es|ao)/camaroes/gambas?/miolo de camarao/(king |tiger )?prawns?/shrimps?|15|marisco
lavagante|lavagante;lagosta|lavagante/lagosta/lobster/carabineiros?|100|marisco
vieiras|miolo vieira|(miolo de )?vieiras?/scallops?|25|marisco
mistura de marisco|mistura marisco;preparado marisco|(mistura|misto|mix) de mariscos?/mariscada/seafood( mix)?|400|marisco
berbigão|berbigão;amêijoa|(miolo de )?berbigao/conquilhas?/cockles?|100|marisco
amêijoas|amêijoa|ameijoas?/clams?|15|marisco
mexilhão|mexilhão|mexilho?(es|ao)/mexilhoes/mussels?|15|marisco
delícias do mar|delícias do mar|delicias d[eo] (mar|lagosta)/princesas do mar/caranguejo/(white )?crabmeat/crab( sticks| meat)?/sapateira|16|marisco
ovos|ovos classe|ovos?( inteiros?)?/ovos? de codorniz/quail eggs?/gemas?( de ovo)?/claras?( de ovo)?/eggs?/egg (yolks?|whites?)|60|ovo
leite|leite uht meio gordo|leite( meio-gordo| gordo| magro)?/(whole |semi-skimmed )?milk/buttermilk|200|leite
leite de coco|leite coco|leite de coco/coconut (milk|cream)|400|
bebida vegetal|bebida aveia|bebida (vegetal|de aveia|de amendoa|de soja)/(almond|oat|soya?) milk|200|
natas|natas culinária|natas?( frescas| de bater| para bater| para culinaria| light)?/(single |double |heavy |whipping |soured |sour )?cream/creme fraiche|200|leite
natas vegetais|natas soja;creme vegetal culinário|(natas|creme) (vegeta(l|is)|de soja|de aveia)/vegan cream|200|
manteiga|manteiga com sal|manteiga( sem sal| com sal)?/margarin[ae]/banha/(unsalted |salted )?butter|10|leite
molho bechamel|molho bechamel|(molho )?bechamel( sauce)?|200|leite gluten
queijo ralado|queijo ralado|queijo cheddar( ralado)?/gouda/queijo( ralado| flamengo| para gratinar)?/queijo mozz?arela ralado/(grated )?(cheddar|gruyere|cheese)|30|leite
queijo mozzarella|queijo mozzarella|mozz?arell?a/queijo mozz?arell?a/bolas? de mozz?arella/mini-mozzarellas/burratas?|125|leite
queijo parmesão|queijo parmigiano ralado;queijo parmesão|(queijo )?pecorino( romano)?/parmigiano( reggiano| regiano)?/parmesao( ralado)?/queijo parmesao/parmesan|30|leite
queijo feta|queijo feta|feta/queijo feta|200|leite
queijo creme|queijo creme|queijo[- ]creme/cream cheese/mascarpone/philadelphia/queijo para barrar|150|leite
requeijão|requeijão|requeijao/ricotta|200|leite
queijo de cabra|queijo cabra|queijo de cabra/queijo chevre/goats?'?s? cheese/halloumi|150|leite
queijo fresco|queijo fresco|quei(jos?|jinhos?) frescos?|80|leite
iogurte natural|iogurte natural|iogurtes?( naturais| natural| grego)?/(greek |natural )?yogh?urt|125|leite
arroz|arroz agulha|arroz( agulha| cozido| integral| selvagem| vaporizado)?/(long[- ]grain |white |brown |jasmine )?rice|75|
arroz carolino|arroz carolino|arroz carolino/arroz arborio/arroz para risoto/(risotto|arborio|paella) rice|75|
arroz basmati|arroz basmati|(arroz )?basmati( rice)?|75|
esparguete|massa esparguete|esparguete/(massa )?(spaghetti|linguine|tagliatelle|fettucc?ine)/talharim|80|gluten
massa|massa espirais;massa penne|gnocchi/risoni/massas?( penne| fusilli| espirais| curta| cotovelos?| cotovelinhos| macarrao)?/macarrao/macarronete/penne/fusilli/espirais/pasta( shapes)?/macaroni/rigatoni/farfalle/orzo/pevide|80|gluten
massa para lasanha|massa lasanha|(folhas|placas|massa) (de|para) lasanha/lasagne sheets?/canelones|20|gluten
noodles|noodles|noodles?/massa chinesa/(egg |rice )?noodles/massa de arroz|60|gluten
cuscuz|couscous|cuscuz/cuscus/couscous|60|gluten
bulgur|bulgur|bulgur/trigo sarraceno( cozido)?/cevada perlada|60|gluten
quinoa|quinoa|quinoa|60|
massa folhada|massa folhada|massa folhada/(puff |filo |shortcrust )pastry/massa (quebrada|filo|areada)|230|gluten leite
massa de pizza|massa pizza|(massa|base) (de|para) pizza/pizza (dough|base)|300|gluten
pão|pão forma|pao( de forma| alentejano| rustico| integral| duro| caseiro| do dia anterior)?/(fatias?|carcacas?) de pao/(crusty |white |sourdough )?bread/pa(o|es) de hamburguer/(burger )?buns?/ciabatta/baguetes?/rolls?/pittas?/tostas?/flatbreads?/naans?/papo secos?/paes|50|gluten
pão ralado|pão ralado|pao ralado/(panko )?breadcrumbs/panko|30|gluten
tortilhas|tortilhas trigo|tortil?l?has?/wraps?/(flour |corn )?tortillas?|40|gluten
broa|broa milho|broa( de milho)?|300|gluten
farinha de trigo|farinha trigo|far\. trigo/farinha( de trigo)?( sem fermento| com fermento)?/(plain |self-raising |all-purpose )?flour|15|gluten despensa
farinha de milho|farinha milho|farinha de milho/polenta/cornmeal|100|
amido de milho|amido milho|amido de milho/maizena/farinha maizena/corn ?flour/cornstarch|8|despensa
aveia|flocos aveia|(flocos de )?aveia/farinha de aveia/(rolled |porridge )?oats|40|gluten
batatas|batata|batatas?( novas?| para cozer| para assar| para fritar)?/batatinhas/(new |baby |floury |waxy |baking )?potato(es)?|150|
batata-doce|batata doce|batatas?[- ]doces?/sweet potato(es)?|250|
batata palha|batata frita palha|batata palha/batata frita( palha)?|200|
puré de batata|puré batata|pure de batata|125|
cebola|cebola|cebolas?( roxas?| grandes?| medias?| pequenas?| brancas?| novas?)?/cebolinhas/(red |white |brown )?onions?/chalotas?/shallots?/echalotas?|130|
cebolinho|cebolinho|cebolinho/cebolinha/spring onions?/scallions?/chives|15|
alho|alho seco|alhos?/dentes? de alho/cabecas? de alho/garlic( cloves?)?/cloves? (of )?garlic|5|
alho-francês|alho francês|alhos?[- ]franceses?/alho[- ]frances/alho[- ]porro/leeks?|200|
tomate|tomate|tomates?( maduros?| frescos?| chucha| grandes?)?/(ripe |vine |plum )?tomato(es)?|130|
tomate cherry|tomate cherry|tomates?[- ]?(cherry|cereja|chucha mini)/cherry tomato(es)?|12|
tomate pelado|tomate pelado|tomates? pelados?/tomate em (cubos|pedacos|lata)/(chopped|tinned|canned|plum) tomato(es)?( tin)?|400|
polpa de tomate|polpa tomate|polpa de tomate/molho de tomate/tomate triturado/tomatada/passata/tomato sauce|200|
concentrado de tomate|concentrado tomate|concentrado de tomate/tomato (puree|paste)|15|
tomate seco|tomate seco|tomates? secos?/sun-?dried tomato(es)?|10|
cenoura|cenoura|cenouras?( raladas?| grandes?| medias?| pequenas?)?/carrots?|90|
rebentos de soja|rebentos soja|rebentos de soja/bean ?sprouts|100|
pimento|pimento|capsicum/pimentos?( vermelhos?| verdes?| amarelos?)?/pimentoes/(red |green |yellow |mixed )?(bell )?peppers?|170|
curgete|curgete|c[ou]+rgetes?/courgettes?/zucchinis?|250|
beringela|beringela|beringelas?/aubergines?/eggplants?|300|
abóbora|abóbora|aboboras?( menina| manteiga| hokkaido)?/(butternut )?(squash|pumpkin)|500|
espinafres|espinafres|espinafres?( frescos| congelados)?/(baby )?spinach|200|
brócolos|brócolos|bro[ck][ou]los?/(tenderstem )?broccoli|350|
couve-flor|couve flor|couve[- ]flor/cauliflower( rice)?|700|
couve|couve lombarda|(1 )?bok choy/couves?( lombarda| coracao| portuguesa| galega| branca| roxa| chinesa| de bruxelas)?/repolho/caldo verde/grelos/nabicas/(savoy |red |white |chinese )?cabbage/(curly )?kale/pak choi/brussels sprouts|400|
alface|alface|alfaces?( iceberg| romana)?/(little gem |iceberg )?lettuce/salada mista/mistura de alfaces/mixed leaves/salad leaves/salada verde/baby leaf/salada (gourmet|iberi[ac]a?)|300|
rúcula|rúcula|rucula/rocket|80|
agrião|agrião|agrio?(es|ao)/agrioes/watercress|100|
pepino|pepino|pepinos?/cucumbers?|250|
nabo|nabo|nabos?/turnips?/parsnips?/swede|150|
rabanetes|rabanetes|rabanetes?/radish(es)?|15|
chuchu|chuchu|chuchus?|250|
mandioca|mandioca|mandioca|200|
beterraba|beterraba cozida|beterrabas?/beetroots?|120|
aipo|aipo|aipo/(talos?|hastes?) de aipo/celery( sticks?| stalks?)?/celeriac|40|
funcho|bolbo funcho|funcho/fennel( bulbs?)?|250|
espargos|espargos|espargos?/asparagus|20|
feijão-verde|feijão verde|feijao[- ]verde/vagens/(green |french |runner )beans|200|
ervilhas|ervilhas|ervilhas?( congeladas| tortas)?/(frozen |sugar ?snap )?peas/mangetout|150|
favas|favas|favas/broad beans|150|
milho|milho doce lata|milho( doce| cozido)?/(macarocas?|latas?) de milho/sweet ?corn/corn( cobs?)?|140|
cogumelos|cogumelos|champignons?/cogumelos?( frescos| laminados| paris| marron| shiitake| portobello| brancos)?/(button |chestnut |portobello |shiitake )?mushrooms?|15|
feijão|feijão cozido|feijo?(es|ao)( branco| vermelho| encarnado| preto| manteiga| frade| catarino| cozido)*/feijoes/(kidney |black |white |cannellini |butter |haricot |pinto |mixed |borlotti )beans/beans|200|
grão-de-bico|grão bico cozido|grao([- ]de[- ]bico)?( cozido)?/chick-?peas?|200|
lentilhas|lentilhas|lentilhas?( vermelhas| verdes| cozidas)?/(red |green |puy )?lentils|70|
tremoços|tremoços|tremocos?|150|
tofu|tofu biológico|tofu/tempeh/seitan/soja (texturizada|granulada)( fina| demolhada)?|200|
azeitonas|azeitonas|azeitonas?( pretas| verdes)?/(black |green |kalamata )?olives|4|
alcaparras|alcaparras|alcaparras/capers|5|
abacate|abacate|abacates?/avocados?|180|
limão|limão|limo?(es|ao)/limoes/(sumo|raspa|casca) de limao/lemons?( juice| zest| wedges)?|100|
lima|lima|limas?/(sumo|raspa) de lima/limes?( juice| zest| wedges)?|70|
laranja|laranja|laranjas?/(sumo|raspa) de laranja/oranges?( juice| zest)?|200|
maçã|maçã|macas?( reineta| verde)?/apples?|170|
pera|pera|peras?/pears?|160|
banana|banana|bananas?|130|
manga|manga|mangas?( madura)?/mango(es)?( chutney)?|300|
ananás|ananás calda|ananas/abacaxi/pineapple|1000|
romã|romã|roma|300|
kiwi|kiwi|kiwis?|80|
pêssego|pêssego|pessegos?/peach(es)?|150|
uvas|uva|uvas/grapes/passas( de uva)?/uvas passas/sultanas?/raisins|100|
morangos|morango|morangos?/strawberr(y|ies)|15|
melancia|melancia|melancia/watermelon|500|
meloa|meloa;melão|meloa( galia)?/mela?o( verde)?/melon|500|
maracujá|maracujá|maracujas?( frescos)?/passion ?fruit|40|
figos|figos|figos?( secos| frescos)?/figs?|30|
tâmaras|tâmaras|tamaras?( medjool)?/dates|10|
ameixas secas|ameixa seca|ameixas?( secas| em fatias)?/prunes|10|
alperces secos|alperce seco|alperces?( secos?| desidratados?)?/apricots?|10|
coco ralado|coco ralado|coco ralado/desiccated coconut|30|
coentros|coentros|cilantro/coentros?( frescos| picados)?/(fresh )?coriander|25|
salsa|salsa|salsa( fresca| picada)?/(flat-leaf )?parsley|25|
hortelã|hortelã|hortela/(fresh )?mint|25|
manjericão|manjericão|manjericao/(folhas de )?manjericao( fresco)?/basil|25|
gengibre|gengibre|gengibre( fresco| ralado)?/(fresh )?ginger|15|
malagueta|malagueta|jalapenos?/pimentas? de cheiro/pimenta dedo de moca/malaguetas?/piri[- ]?piri/(red |green )?chill?i(es)?|5|despensa
caldo|caldo galinha|caldos?( de (carne|galinha|legumes|peixe|marisco))?/cubos? de caldo( de [a-z]+)?/(hot )?(chicken|beef|vegetable|fish|lamb) (stock|broth)( cubes?)?/stock( cube)?|10|despensa
vinho branco|vinho branco|vinho branco/(dry )?white wine|150|
vinho tinto|vinho tinto|vinho tinto/vinho/red wine|150|
vinho do Porto|vinho porto|vinho do porto/vinho da madeira/port( wine)?/sherry|50|
cerveja|cerveja|cervejas?( preta)?/beer/ale|330|gluten
brandy|brandy|brandy/aguardente/conhaque/whisky|30|despensa
chocolate|chocolate culinária|(chocolate|cacau)( preto| meio amargo| amargo| em po| de leite)*/(pepitas?|gotas) de chocolate/(dark |milk |semi-sweet )?chocolate( chips)?/(dutch-processed |unsweetened )*cocoa( powder)?|30|leite
leite condensado|leite condensado|leite condensado/condensed milk|370|leite
gorgonzola|queijo gorgonzola;queijo azul|(queijo )?gorgonzola/(queijo )?roquefort/blue cheese|150|leite
pistácios|pistácio|pistacios?/pistachios?|30|frutos
molho barbecue|molho barbecue|molho (barbecue|bbq)/bbq sauce|30|
mel|mel|mel/honey/maple syrup|15|
maionese|maionese|maionese/mayonnaise/mayo|15|ovo
ketchup|ketchup|ketchup|15|
mostarda|mostarda|mostarda( de dijon| antiga)?/(dijon |wholegrain |english )?mustard( powder| seeds?)?|10|despensa
molho de soja|molho soja|molho de soja/(dark |light )?soy sauce|15|
pesto|pesto|pesto|20|leite frutos
húmus|húmus;hummus|hummus/humus|100|
molho inglês|molho inglês|molho ingles/worcestershire sauce|5|despensa
tahini|tahini|tahini/pasta de sesamo|15|
molho picante|molho picante;sriracha|molho picante( buffalo)?/(molho )?sriracha/(molho )?tabasco/(rose )?harissa( paste)?/hot sauce/gochujang|5|despensa
avelãs|miolo avelã|(miolo de )?avelas?/hazelnuts?|30|frutos
nozes|miolo noz|nozes/miolo de noz/walnuts/pecans?|30|frutos
amêndoas|amêndoa|amendoas?( laminadas?| raladas?)?/miolo de amendoa/(flaked |ground )?almonds/farinha de amendoa|30|frutos
cajus|caju|cajus?/cashews?( nuts)?|30|frutos
amendoins|amendoim|amendoins?/amendoim/manteiga de amendoim/peanuts?( butter)?|30|frutos
pinhões|pinhões|pinho?(es|ao)/pinhoes/pine nuts|15|frutos
castanhas|castanhas|castanhas/chestnuts|12|
azeite|azeite|azeite( virgem)?( extra)?/fio de azeite/(extra[- ]virgin )?olive oil|15|despensa
óleo|óleo alimentar|oleo( vegetal| alimentar| de girassol)?/(vegetable |sunflower |rapeseed |sesame |groundnut )?oil/oleo de (sesamo|coco)|15|despensa
vinagre|vinagre|vinagre( balsamico| de vinho( tinto| branco)?| de cidra| de maca| de arroz)?/(red wine |white wine |balsamic |cider |rice |sherry )?vinegar|15|despensa
sal|sal|sal( grosso| fino| marinho)?/flor de sal/(sea )?salt|5|despensa
pimenta|pimenta preta|pimenta( preta| branca| de caiena| moida)?/(black |white )?pepper(corns)?/cayenne( pepper)?/(ground )?black pepper|2|despensa
açúcar|açúcar|acucar( amarelo| mascavado| em po| branco)?/(caster |brown |soft |granulated )*sugar|10|despensa
colorau|pimentão doce saqueta|colorau/pimentao[- ]doce/massa de pimentao/paprica( fumada)?/(smoked |sweet )?paprika|5|despensa
louro|louro|(folhas? de )?louro/bay lea(f|ves)|1|despensa
orégãos|orégãos|oregaos?/oregano/mangericao seco|2|despensa
tomilho|tomilho|tomilho/thyme( sprigs| leaves)?|2|despensa
alecrim|alecrim|alecrim/rosemary( sprigs)?|2|despensa
especiarias|caril|cominhos?/cumin( seeds?)?/caril/curry( powder| paste| leaves)?/acafrao( das indias)?/curcuma/turmeric/saffron/noz[- ]moscada/nutmeg/canela/cinnamon/cravinhos?/mistura de pimentas/marjoram/manjerona/segurelha/sumac/nigella seeds/five-spice( powder)?/fajita seasoning/cajun/cardamom/(star )?anise/(garam masala)/ervas( aromaticas| de provence| finas)?/(aroma de )?baunilha/(pure )?vanilla( extract| paste)?/zimbro/aneto/estragao/cardamomos?/salvia/rosmaninho/za.?atar/italian seasoning/chaat masala/anis( estrelado)?/(mistura de )?sementes( de (chia|girassol|papoila|sesamo))?/(mixed |dried )herbs/especiarias/allspice/coriander seeds?/ground coriander/coentros em po/(chill?i|garlic|onion) (powder|flakes|granules)/(alho|cebola) em po/endro/dill/tarragon/sage/salva/sesame seeds/(sementes de )?sesamo/fennel seeds|2|despensa
fermento|fermento pó|fermento( em po| de padeiro)?/bicarbonato( de sodio)?/baking powder/(bicarbonate of|baking) soda/(dried )?yeast|5|despensa
água|água|agua( a ferver| quente| fria| morna| da cozedura)?/(cold |boiling |warm )?water|0|despensa
`;

export const semAcentos = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export const INGREDIENTES = TABELA.trim().split('\n').map((linha) => {
  // A coluna do meio também pode ter "|" lá dentro, por isso conta-se a partir das pontas
  const partes = linha.split('|');
  return {
    nome: partes[0], procura: partes[1],
    peso: Number(partes.at(-2)), marcas: partes.at(-1).split(' ').filter(Boolean),
    padrao: new RegExp(`(?<![a-z])(?:${partes.slice(2, -2).join('|').split('/').join('|')})(?![a-z])`, 'g'),
  };
});
export const porNome = new Map(INGREDIENTES.map((i) => [i.nome, i]));

// ---------- Medidas: quantas gramas (ou ml) vale cada uma ----------
const MEDIDAS = [
  [/^(kg|kgs|quilos?|kilos?|kd)\b/, 1000], [/^(g|gr|grs|gramas?|grams?)\b/, 1],
  [/^(l|lt|litros?|litres?|liters?)\b/, 1000], [/^dl\b/, 100], [/^cl\b/, 10], [/^ml\b/, 1],
  [/^(lb|lbs|pounds?)\b/, 454], [/^(oz|ounces?)\b/, 28],
  [/^(colher(es)?|col|c|cs)\.? ?(\(?de\)? ?)?sopa\b|^(heaped |level |rounded )?(tbsps?|tablespoons?)\b|^cs\b/, 15],
  [/^(colher(es)?|col|c)\.? ?(de )?sobremesa\b/, 10],
  [/^(colher(es)?|col|c)\.? ?(de )?cha\b|^(heaped |level |rounded )?(tsps?|teaspoons?)\b/, 5],
  [/^(colher(es)?|col|c)\.? ?(de )?cafe\b/, 3], [/^colher(es)?\b/, 15],
  [/^chavenas? (de )?cafe\b/, 80], [/^(chavenas?|canecas?|copos?|cups?|mugs?)( de cha| almocadeiras?)?\b/, 200],
  [/^(dentes?|cloves?)\b/, 5], [/^(pitadas?|pinch(es)?|gotas?|dash|few drops)\b/, 1], [/^(fios?|drizzle|knob|noz)\b/, 10],
  [/^(raminhos?|ramos?|molhos?|molhinhos?|hastes?|pes?|small bunch|large bunch|bunch|handfuls?|punhados?|mao cheia)\b/, 25],
  [/^(folhas?|leaf|leaves)\b/, 2], [/^(fatias?|slices?|rodelas?|rashers?|tiras?)\b/, 25],
];
const NUMEROS = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, meia: 0.5, meio: 0.5, one: 1, two: 2, half: 0.5, a: 1 };

// "1 1/2", "1,5", "2-3" -> número
function lerQuantidade(t) {
  let m = t.match(/^(\d+) +(\d+)\/(\d+)/); if (m) return [Number(m[1]) + m[2] / m[3], m[0].length];
  m = t.match(/^(\d+)\/(\d+)/); if (m) return [m[1] / m[2], m[0].length];
  m = t.match(/^(\d+(?:[.,]\d+)?)(?: ?(?:-|a|ou|to|or) ?(\d+(?:[.,]\d+)?)(?= ?[a-z(]))?/);
  if (m) { const a = parseFloat(m[1].replace(',', '.')); const b = m[2] ? parseFloat(m[2].replace(',', '.')) : a; return [b > a ? (a + b) / 2 : a, m[0].length]; }
  m = t.match(/^([a-z]+)\b/); if (m && NUMEROS[m[1]]) return [NUMEROS[m[1]], m[0].length];
  return [null, 0];
}

// Descobre que ingrediente é: ganha o nome mais comprido ("leite de coco" ganha a "leite")
function reconhecer(texto) {
  let melhor = null, tamanho = 0;
  for (const ing of INGREDIENTES) {
    for (const m of texto.matchAll(ing.padrao)) if (m[0].length > tamanho) { melhor = ing; tamanho = m[0].length; }
  }
  return melhor;
}

// "500 g de frango em pedaços" -> { nome: 'frango', gramas: 500 }
// Devolve null quando não reconhece o ingrediente.
export function lerIngrediente(linha) {
  let t = semAcentos(linha.replace(/(\d)?([½¼¾⅓⅔⅛])/g, (_, n, f) => `${n ? n + ' ' : ''}${f.normalize('NFKC').replace('⁄', '/')}`))
    .replace(/–/g, '-').replace(/\s+/g, ' ').replace(/^(cerca de|about|aprox\.?|approx\.?|sumo de|raspa de|juice of|juice|zest of|zest|sumo e raspa de) /, '').trim();
  // Primeiro a parte principal; só depois o que vem entre parênteses ou depois da vírgula
  const ing = reconhecer(t.split(/[,(;]| ou | or | para | plus | mais /)[0]) ?? reconhecer(t);
  if (!ing) return null;
  let [n, letras] = lerQuantidade(t);
  t = t.slice(letras).trim();
  const vezes = t.match(/^x ?(\d+)/); // "2 x 400g"
  if (vezes) { n *= Number(vezes[1]); t = t.slice(vezes[0].length).trim(); }
  let gramas = null;
  if (n !== null) {
    const medida = MEDIDAS.find(([r]) => r.test(t));
    if (medida) gramas = n * medida[1];
    else {
      // "2 latas (400 g)" ou "1 polvo com 2 kg": usa o peso escrito mais à frente
      const peso = t.match(/(\d+(?:[.,]\d+)?) ?(kg|g|gr|grs|ml|l)\b/);
      const lata = /^(latas?|frascos?|pacotes?|embalage(m|ns)|emb|cans?|tins?|jars?|packs?|packets?|pouch(es)?)\b/.test(t);
      if (peso) gramas = n * parseFloat(peso[1].replace(',', '.')) * (/^(kg|l)$/.test(peso[2]) ? 1000 : 1);
      else gramas = n * (lata ? Math.max(ing.peso, ing.nome === 'atum em lata' ? 85 : 200) : ing.peso);
    }
  } else gramas = /q\.? ?b|a gosto|to taste|to serve|para servir|garnish|decorar/.test(t) ? Math.min(ing.peso, 10) : ing.peso;
  return { nome: ing.nome, gramas: Math.min(Math.round(gramas * 10) / 10, 5000) };
}

// ---------- Aumentar ou diminuir uma receita ----------
const FRACOES = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 };
const POR_EXTENSO = { um: 1, uma: 1, dois: 2, duas: 2, 'três': 3, quatro: 4, cinco: 5, seis: 6, meio: 0.5, meia: 0.5 };

// 0.5 -> "½", 1.5 -> "1 ½", 266.7 -> "265": números que se conseguem medir na cozinha
function escrever(n, decimais) {
  if (decimais) return (Math.round(n * 100) / 100).toLocaleString('pt-PT', { useGrouping: false });
  if (n >= 100) return String(Math.round(n / 5) * 5);
  if (n >= 10) return String(Math.round(n));
  const quartos = Math.max(1, Math.round(n * 4));
  const inteiro = Math.floor(quartos / 4);
  return [inteiro || '', ['', '¼', '½', '¾'][quartos % 4]].filter((x) => x !== '').join(' ');
}

// "500 g de arroz" x 1,5 -> "750 g de arroz". Muda só a primeira quantidade da linha
export function escalar(linha, fator) {
  if (Math.abs(fator - 1) < 0.001) return linha;
  // Tira as conversões inglesas entre parênteses, que deixavam de bater certo
  let l = linha.replace(/\s*\([^)]*\b(pounds?|lbs?|ounces?|oz|cups?|pints?)\b[^)]*\)/gi, '');
  const extenso = l.match(/^(um|uma|dois|duas|três|quatro|cinco|seis|meio|meia)(?=\s)/i);
  if (extenso) return escrever(POR_EXTENSO[extenso[1].toLowerCase()] * fator) + l.slice(extenso[0].length);
  const um = '(?:\\d+ +\\d+/\\d+|\\d+/\\d+|\\d+ ?[½¼¾⅓⅔⅛]|[½¼¾⅓⅔⅛]|\\d+(?:[.,]\\d+)?)';
  const valor = (x) => {
    const fr = x.match(/[½¼¾⅓⅔⅛]/);
    if (fr) return (parseInt(x, 10) || 0) + FRACOES[fr[0]];
    const m = x.match(/^(?:(\d+) +)?(\d+)\/(\d+)$/);
    return m ? (Number(m[1]) || 0) + m[2] / m[3] : parseFloat(x.replace(',', '.'));
  };
  return l.replace(new RegExp(`(${um})(\\s*(?:-|–|a|ou|to)\\s*)?(${um})?(\\s*(?:kg|quilos?|l|lt|litros?|dl)\\b)?`), (tudo, a, liga, b, grande) => {
    // "2-3 cenouras": aumentam os dois. "2 400g": o segundo número é o peso da lata, não se mexe
    const fim = liga && b ? liga + escrever(valor(b) * fator, grande) : (liga ?? '') + (b ?? '');
    return escrever(valor(a) * fator, grande) + fim + (grande ?? '');
  }).replace(/([\d¼½¾][^(]*\()(\d+(?:[.,]\d+)?)(\s*(?:g|gr|gramas|ml)\))/i, (tudo, antes, n, g) =>
    // "½ cup (114g)": o peso entre parênteses também muda. Nas latas e pacotes é o peso de cada um, fica igual
    /\b(latas?|cans?|tins?|pacotes?|embalage(m|ns)|frascos?|jars?)\b/i.test(l) ? tudo : antes + escrever(valor(n) * fator) + g);
}
