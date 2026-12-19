-- ============================================================
-- CESTO: base de dados (colar no Supabase > SQL Editor > Run)
-- Cria as tabelas e as regras de segurança.
-- A regra principal: cada pessoa só vê a lista da SUA família.
-- ============================================================

-- Uma linha por família. O "código" é o que se dá aos familiares para entrarem.
create table public.familias (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(nome) between 1 and 60),
  codigo text not null unique,
  loja_favorita text,
  criado_em timestamptz not null default now()
);

-- Quem pertence a cada família
create table public.membros (
  familia_id uuid not null references public.familias on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  nome text not null check (char_length(nome) between 1 and 40),
  primary key (familia_id, user_id)
);
create index membros_user on public.membros (user_id);

-- Os artigos da lista de compras
create table public.itens (
  id uuid primary key default gen_random_uuid(),
  familia_id uuid not null references public.familias on delete cascade,
  nome text not null check (char_length(nome) between 1 and 120),
  quantidade numeric not null default 1 check (quantidade > 0 and quantidade < 1000),
  riscado boolean not null default false,
  riscado_por text,
  -- produto escolhido em cada loja, ex.: {"continente":"4421406"}
  escolhas jsonb not null default '{}',
  -- preço escrito à mão, para quando não há preço automático
  preco_manual numeric check (preco_manual >= 0),
  criado_em timestamptz not null default now()
);
create index itens_familia on public.itens (familia_id);

-- ---------- Segurança ----------
alter table public.familias enable row level security;
alter table public.membros  enable row level security;
alter table public.itens    enable row level security;

-- Função interna: "esta pessoa pertence a esta família?"
-- Fica num esquema privado, que a internet não consegue chamar.
create schema if not exists privado;
grant usage on schema privado to authenticated;
create function privado.e_membro(f uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membros where familia_id = f and user_id = (select auth.uid()));
$$;
revoke all on function privado.e_membro(uuid) from public;
grant execute on function privado.e_membro(uuid) to authenticated;

create policy "ver a minha família" on public.familias
  for select to authenticated using (privado.e_membro(id));
create policy "mudar a minha família" on public.familias
  for update to authenticated using (privado.e_membro(id)) with check (privado.e_membro(id));
create policy "ver membros da minha família" on public.membros
  for select to authenticated using (privado.e_membro(familia_id));
create policy "sair da família" on public.membros
  for delete to authenticated using (user_id = (select auth.uid()));
create policy "mexer nos itens da minha família" on public.itens
  for all to authenticated using (privado.e_membro(familia_id)) with check (privado.e_membro(familia_id));

-- Permissões mínimas. Quem não entrou (anon) não vê nada.
revoke all on public.familias, public.membros, public.itens from anon, authenticated;
grant select on public.familias to authenticated;
grant update (nome, loja_favorita) on public.familias to authenticated; -- o código não se muda
grant select, delete on public.membros to authenticated;
grant select, insert, update, delete on public.itens to authenticated;

-- ---------- Criar e entrar numa família ----------
-- O código tem 10 letras/números ao acaso (sem 0, O, 1, I, para não confundir).
create function public.criar_familia(nome_familia text, nome_pessoa text) returns public.familias
language plpgsql security definer set search_path = '' as $$
declare
  letras constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- 32 caracteres
  aleatorio bytea := extensions.gen_random_bytes(10);
  cod text := '';
  nova public.familias;
begin
  if auth.uid() is null then raise exception 'Sem sessão'; end if;
  for i in 0..9 loop
    cod := cod || substr(letras, (get_byte(aleatorio, i) % 32) + 1, 1);
  end loop;
  insert into public.familias (nome, codigo) values (trim(nome_familia), cod) returning * into nova;
  insert into public.membros values (nova.id, auth.uid(), trim(nome_pessoa));
  return nova;
end $$;

create function public.entrar_familia(codigo_familia text, nome_pessoa text) returns public.familias
language plpgsql security definer set search_path = '' as $$
declare f public.familias;
begin
  if auth.uid() is null then raise exception 'Sem sessão'; end if;
  select * into f from public.familias
    where codigo = upper(regexp_replace(codigo_familia, '[^a-zA-Z0-9]', '', 'g'));
  if not found then raise exception 'Código errado'; end if;
  insert into public.membros values (f.id, auth.uid(), trim(nome_pessoa))
    on conflict (familia_id, user_id) do update set nome = excluded.nome;
  return f;
end $$;

revoke all on function public.criar_familia(text, text), public.entrar_familia(text, text) from public, anon;
grant execute on function public.criar_familia(text, text), public.entrar_familia(text, text) to authenticated;

-- ---------- Tempo real ----------
-- Faz com que um risco num telemóvel apareça logo nos outros
alter publication supabase_realtime add table public.itens;
