-- =====================================================================
-- PC FINDER — estrutura do banco (Supabase / PostgreSQL)
-- Execute uma vez em um projeto novo: Supabase → SQL Editor → Run.
-- Depois, opcionalmente, execute supabase/seed.sql (base demonstrativa).
-- gen_random_uuid() já faz parte do PostgreSQL 13+.
-- =====================================================================


create type public.product_condition as enum ('novo', 'usado');
create type public.condition_filter as enum ('novo', 'usado', 'qualquer');
create type public.offer_availability as enum ('disponivel', 'indisponivel');
create type public.data_source as enum ('demo', 'integracao');

-- ---------- Catálogo ----------
create table public.categories (
  id text primary key,
  label text not null
);

create table public.marketplaces (
  id text primary key,
  name text not null,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

-- Produtos: um registro por modelo. "fingerprint" (marca|modelo normalizados) impede duplicações.
create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  brand text not null,
  model text not null,
  category_id text not null references public.categories (id),
  specs jsonb not null default '[]'::jsonb,
  attrs jsonb not null default '{}'::jsonb,
  keywords text[] not null default '{}',
  image_url text check (image_url is null or image_url ~ '^https://'),
  source public.data_source not null default 'integracao',
  fingerprint text not null unique,
  created_at timestamptz not null default now()
);
create index products_category_idx on public.products (category_id);
create index products_keywords_idx on public.products using gin (keywords);

-- Ofertas: várias por produto (lojas, marketplaces, novo/usado).
create table public.offers (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  marketplace_id text not null references public.marketplaces (id),
  external_id text,
  price numeric(12, 2) not null check (price > 0),
  condition public.product_condition not null,
  seller text,
  url text check (url is null or url ~ '^https://'),
  availability public.offer_availability not null default 'disponivel',
  source public.data_source not null default 'integracao',
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (marketplace_id, external_id)
);
create index offers_product_price_idx on public.offers (product_id, price);

-- Histórico de preços: preenchido pelo coletor (servidor) a cada atualização de oferta.
create table public.price_history (
  id bigint generated always as identity primary key,
  product_id uuid not null references public.products (id) on delete cascade,
  offer_id uuid references public.offers (id) on delete set null,
  price numeric(12, 2) not null check (price > 0),
  recorded_at timestamptz not null default now()
);
create index price_history_product_idx on public.price_history (product_id, recorded_at);

-- ---------- Usuários (auth.users é gerenciado pelo Supabase Auth) ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '',
  email text not null,
  plan text not null default 'gratuito' check (plan in ('gratuito', 'pro', 'premium')),
  preferences jsonb not null default '{"categories": [], "condition": "qualquer"}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.favorites (
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

create table public.comparisons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  product_ids uuid[] not null check (cardinality(product_ids) between 1 and 8),
  created_at timestamptz not null default now()
);

create table public.price_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  target_price numeric(12, 2) not null check (target_price > 0),
  condition public.condition_filter not null default 'qualquer',
  created_at timestamptz not null default now(),
  last_notified_at timestamptz
);
create index price_alerts_user_idx on public.price_alerts (user_id);

create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  email text not null check (char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  subject text not null check (char_length(subject) <= 120),
  message text not null check (char_length(message) between 10 and 2000),
  created_at timestamptz not null default now()
);

-- Cria o perfil automaticamente no cadastro.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, name, email)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'name', ''), new.email);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Row Level Security ----------
alter table public.categories enable row level security;
alter table public.marketplaces enable row level security;
alter table public.products enable row level security;
alter table public.offers enable row level security;
alter table public.price_history enable row level security;
alter table public.profiles enable row level security;
alter table public.favorites enable row level security;
alter table public.comparisons enable row level security;
alter table public.price_alerts enable row level security;
alter table public.contact_messages enable row level security;

-- Catálogo: leitura pública; escrita apenas pelo servidor (chave secreta ignora RLS).
create policy "catalogo leitura" on public.categories for select to anon, authenticated using (true);
create policy "catalogo leitura" on public.marketplaces for select to anon, authenticated using (true);
create policy "catalogo leitura" on public.products for select to anon, authenticated using (true);
create policy "catalogo leitura" on public.offers for select to anon, authenticated using (true);
create policy "catalogo leitura" on public.price_history for select to anon, authenticated using (true);

-- Dados do usuário: cada um só vê e altera o que é seu.
create policy "perfil proprio leitura" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "perfil proprio edicao" on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "favoritos proprios" on public.favorites for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "comparacoes proprias" on public.comparisons for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "alertas proprios" on public.price_alerts for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Contato: qualquer visitante pode enviar; ninguém lê pelo navegador.
create policy "contato envio" on public.contact_messages for insert to anon, authenticated with check (true);
