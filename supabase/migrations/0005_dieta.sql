-- Dieta: o que foi feito de cada refeição do plano (marcar, foto, troca).
-- Ao marcar, os itens viram linhas em foods_log (ids guardados em "registros"), então Hoje e Nutrição contam as calorias.
create table public.diet_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  data date not null,
  refeicao text not null,
  feito boolean not null default false,
  troca text,
  foto_path text,
  registros uuid[] not null default '{}',
  nota text,
  updated_at timestamptz not null default now(),
  unique (user_id, data, refeicao)
);
create index on public.diet_log (user_id, data desc);

alter table public.diet_log enable row level security;
create policy "dono" on public.diet_log for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
