-- ============================================================
-- CESTO, fase 2: plano semanal (colar no Supabase > SQL Editor > Run)
-- Só acrescenta duas colunas. Não apaga nem muda nada do que existe.
-- As regras de segurança das tabelas continuam a valer para elas.
-- ============================================================

-- O plano da semana e as respostas às perguntas, partilhados pela família
alter table public.familias add column if not exists plano jsonb
  check (plano is null or pg_column_size(plano) < 20000);
grant update (plano) on public.familias to authenticated;

-- Quantidade que as receitas pedem ("600 g de cebola")
alter table public.itens add column if not exists gramas numeric
  check (gramas > 0 and gramas <= 100000);

-- Quando alguém muda o plano, os outros telemóveis veem logo
-- (cada pessoa só recebe mudanças da sua família, por causa das regras já criadas)
do $$ begin
  if not exists (select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'familias') then
    alter publication supabase_realtime add table public.familias;
  end if;
end $$;
