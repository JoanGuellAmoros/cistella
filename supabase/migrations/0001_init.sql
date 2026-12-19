-- Cistella · esquema inicial per a Supabase (Postgres)
-- Executa aquest fitxer sencer al SQL Editor del teu projecte Supabase.

-- 1. Taules ---------------------------------------------------------------

create table if not exists public.workspaces (
  id uuid primary key,
  codi text not null unique,
  nom text not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.stores (
  id uuid primary key,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  nom text not null,
  color text not null default '#2F7D5B',
  ordre integer not null default 0,
  actiu boolean not null default true,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists stores_workspace_idx on public.stores (workspace_id);

create table if not exists public.products (
  id uuid primary key,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  nom text not null,
  categoria text,
  unitat_base text not null default 'unitat' check (unitat_base in ('kg', 'L', 'unitat')),
  actiu boolean not null default true,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists products_workspace_idx on public.products (workspace_id);

create table if not exists public.price_entries (
  id uuid primary key,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  store_id uuid not null references public.stores(id) on delete cascade,
  preu numeric(10, 2) not null check (preu >= 0),
  pack_qty numeric(12, 3) not null check (pack_qty > 0),
  pack_unitat text not null check (pack_unitat in ('kg', 'g', 'L', 'ml', 'unitat')),
  data date not null,
  nota text,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists price_entries_workspace_idx on public.price_entries (workspace_id);
create index if not exists price_entries_product_idx on public.price_entries (product_id);
create index if not exists price_entries_store_idx on public.price_entries (store_id);

create table if not exists public.lists (
  id uuid primary key,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  nom text not null,
  estat text not null default 'activa' check (estat in ('activa', 'arxivada')),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists lists_workspace_idx on public.lists (workspace_id);

create table if not exists public.list_items (
  id uuid primary key,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  list_id uuid not null references public.lists(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  quantitat numeric(12, 3) not null default 1 check (quantitat > 0),
  unitat text not null default 'unitat' check (unitat in ('kg', 'g', 'L', 'ml', 'unitat')),
  marcat boolean not null default false,
  nota text,
  ordre integer not null default 0,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists list_items_workspace_idx on public.list_items (workspace_id);
create index if not exists list_items_list_idx on public.list_items (list_id);

-- 2. Permisos per al client anònim ---------------------------------------
-- L'app no té login: tothom que tingui el codi de l'espai pot llegir i escriure.
-- No hi guardis dades personals sensibles.

grant usage on schema public to anon, authenticated;

grant select, insert, update, delete on public.workspaces to anon, authenticated;
grant select, insert, update, delete on public.stores to anon, authenticated;
grant select, insert, update, delete on public.products to anon, authenticated;
grant select, insert, update, delete on public.price_entries to anon, authenticated;
grant select, insert, update, delete on public.lists to anon, authenticated;
grant select, insert, update, delete on public.list_items to anon, authenticated;

alter table public.workspaces enable row level security;
alter table public.stores enable row level security;
alter table public.products enable row level security;
alter table public.price_entries enable row level security;
alter table public.lists enable row level security;
alter table public.list_items enable row level security;

do $$
declare
  t text;
begin
  foreach t in array array['workspaces', 'stores', 'products', 'price_entries', 'lists', 'list_items']
  loop
    execute format('drop policy if exists "cistella_accés_obert" on public.%I', t);
    execute format(
      'create policy "cistella_accés_obert" on public.%I for all to anon, authenticated using (true) with check (true)',
      t
    );
  end loop;
end $$;

-- 3. Realtime (sincronització en directe) ---------------------------------

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.stores;
    alter publication supabase_realtime add table public.products;
    alter publication supabase_realtime add table public.price_entries;
    alter publication supabase_realtime add table public.lists;
    alter publication supabase_realtime add table public.list_items;
  end if;
exception
  when duplicate_object then null;
end $$;
