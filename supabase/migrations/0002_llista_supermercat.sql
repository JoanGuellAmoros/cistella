-- Cistella · supermercat assignat a cada llista
-- Executa aquest fitxer sencer al SQL Editor del teu projecte Supabase
-- (després de 0001_init.sql). És idempotent: el pots executar més d'un cop.

alter table public.lists
  add column if not exists store_id uuid references public.stores(id) on delete set null;

create index if not exists lists_store_idx on public.lists (store_id);
