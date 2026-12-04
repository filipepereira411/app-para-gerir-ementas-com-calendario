-- Script completo do Gestor de Ementas para Supabase.
-- ATENÇÃO: apaga os dados da tabela estados e recria tudo.
-- Executar no Supabase → SQL Editor → New query → Run.
-- Organização: https://supabase.com/dashboard/org/raorwdnbveczbskushqa
-- SQL Editor: https://supabase.com/dashboard/project/<ref>/sql/new
-- (<ref> vem de SUPABASE_URL; o slug da org não é usado pela API.)

drop table if exists public.estados;

create table public.estados (
  user_id uuid primary key references auth.users(id) on delete cascade,
  dados jsonb not null default '{}'::jsonb,
  atualizado_em timestamptz not null default now()
);

alter table public.estados enable row level security;

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.estados to authenticated;

create policy "estados: ler o proprio"
  on public.estados for select to authenticated
  using (auth.uid() = user_id);

create policy "estados: inserir o proprio"
  on public.estados for insert to authenticated
  with check (auth.uid() = user_id);

create policy "estados: atualizar o proprio"
  on public.estados for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "estados: apagar o proprio"
  on public.estados for delete to authenticated
  using (auth.uid() = user_id);

notify pgrst, 'reload schema';

-- Linha de exemplo para o primeiro utilizador existente (sem utilizador, não insere nada).
do $$
declare
  uid uuid;
begin
  select id into uid from auth.users order by created_at limit 1;

  if uid is null then
    raise notice 'Sem utilizadores em auth.users: cria um utilizador e corre este bloco novamente.';
  elsif exists (select 1 from public.estados where user_id = uid) then
    raise notice 'Já existe linha para este utilizador; nada inserido.';
  else
    insert into public.estados (user_id, dados)
    values (
      uid,
      jsonb_build_object(
        'versao', 1,
        'ementas', jsonb_build_array(),
        'eventos', jsonb_build_array(
          jsonb_build_object(
            'id', 'id-exemplo-1',
            'titulo', 'Exemplo: almoço',
            'data', to_char(current_date, 'YYYY-MM-DD'),
            'diaInteiro', true,
            'inicio', '',
            'fim', '',
            'categoria', 'almoco',
            'ementaId', '',
            'notas', 'Evento de exemplo criado pelo SQL.'
          )
        ),
        'plano', jsonb_build_object(),
        'preferencias', jsonb_build_object('tema', 'claro'),
        'categoriasVisiveis', jsonb_build_array('almoco', 'jantar', 'sobremesa', 'compras', 'outros')
      )
    );
    raise notice 'Linha de exemplo criada para o utilizador %.', uid;
  end if;
end $$;
