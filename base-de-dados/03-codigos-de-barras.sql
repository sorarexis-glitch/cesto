-- ============================================================
-- CESTO, fase 3: códigos de barras (colar no Supabase > SQL Editor > Run)
-- Guarda o que a família ensinou: "este código é o leite".
-- Só cria uma tabela nova. Não muda nada do que existe.
-- ============================================================
create table if not exists public.codigos (
  familia_id uuid not null references public.familias on delete cascade,
  codigo text not null check (codigo ~ '^[0-9]{6,14}$'),
  nome text not null check (char_length(nome) between 1 and 120),
  primary key (familia_id, codigo)
);
alter table public.codigos enable row level security;
create policy "mexer nos códigos da minha família" on public.codigos
  for all to authenticated using (privado.e_membro(familia_id)) with check (privado.e_membro(familia_id));
revoke all on public.codigos from anon, authenticated;
grant select, insert, update, delete on public.codigos to authenticated;
