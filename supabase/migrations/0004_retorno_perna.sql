-- Ajuste da perna direita (01/11/2026): pausa, 8 níveis de retorno, regra das 24h e fortalecimento
alter table public.profiles add column if not exists pausa_ate date;
alter table public.profiles drop constraint if exists profiles_retorno_nivel_check;
alter table public.profiles add constraint profiles_retorno_nivel_check check (retorno_nivel between 1 and 8);

alter table public.run_feedback add column if not exists mancando boolean not null default false;
alter table public.run_feedback add column if not exists manha text check (manha in ('sumiu','igual','piorou'));

alter table public.workout_sessions drop constraint if exists workout_sessions_tipo_check;
alter table public.workout_sessions add constraint workout_sessions_tipo_check
  check (tipo in ('musculacao','corrida','pilates','muaythai','fortalecimento','outro'));
