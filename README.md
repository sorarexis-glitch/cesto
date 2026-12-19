# Cesto

Lista de compras da família, com preços do Continente e do Pingo Doce.
Uso pessoal, sem ligação às lojas.

| Pasta | O que tem |
|---|---|
| `docs/` | A app (é isto que o telemóvel abre) |
| `docs/config.js` | A ligação ao Supabase |
| `docs/dados/precos.json` | Os preços, renovados todos os dias |
| `docs/dados/receitas.json` | As receitas: título, ingredientes e link (nunca o modo de preparação) |
| `docs/dados/codigos.json` | Códigos de barras do Continente (crescem todos os dias) |
| `docs/dados/nomes.json` | Nomes de produtos vendidos em Portugal, da Open Food Facts (licença ODbL) |
| `docs/dados/nomes-lojas.json` | Códigos e nomes tirados do site do Auchan, para o scan (crescem todos os dias) |
| `docs/ingredientes.js` | O dicionário que liga ingredientes a produtos |
| `docs/plano.js` | Escolhe as refeições da semana e faz as contas |
| `docs/gostos.js` | Os 👍 e 👎 da família e o que o plano aprende com eles |
| `docs/ecra-camara.js` | A câmara que lê códigos de barras |
| `docs/leitor.js` | O leitor de códigos de barras, feito para esta app |
| `docs/corredores.js` | Arruma a lista por corredores do supermercado |
| `recolha/` | Os programas que vão buscar preços e receitas |
| `base-de-dados/` | O que colar no Supabase |
| `.github/workflows/` | O robô diário do GitHub |

**Ver no computador:** `npx serve docs`
**Testes:** `npm run testar`
