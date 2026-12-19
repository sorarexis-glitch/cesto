-- ============================================================
-- CESTO: preços do Intermarché (colar no Supabase > SQL Editor > Run)
-- O site do Intermarché não deixa recolher preços. Por isso guardam-se
-- os que a família escreve ao ler o código na loja.
-- Só acrescenta duas colunas. As regras de segurança já existentes valem para elas.
-- ============================================================
alter table public.codigos add column if not exists preco_intermarche numeric
  check (preco_intermarche > 0 and preco_intermarche < 10000);
alter table public.codigos add column if not exists preco_em date;
