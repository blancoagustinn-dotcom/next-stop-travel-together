-- ==========================================================================
-- Next Stop Travel Together — esquema de base de datos (Postgres / Supabase)
-- Ejecutá este archivo en:  Supabase Dashboard > SQL Editor > New query
-- ==========================================================================

-- --- Enums ---------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_type where typname = 'reel_category') then
    create type reel_category as enum
      ('Error', 'Debate', 'Storytelling', 'Servicio/Venta', 'Servicio VIP');
  end if;

  if not exists (select 1 from pg_type where typname = 'reel_status') then
    create type reel_status as enum
      ('idea', 'guion', 'grabado', 'editado', 'publicado');
  end if;

  if not exists (select 1 from pg_type where typname = 'metric_platform') then
    create type metric_platform as enum ('ig', 'tiktok');
  end if;
end$$;

-- --- Tabla: reels (piezas de contenido) ----------------------------------
create table if not exists public.reels (
  id            uuid primary key default gen_random_uuid(),
  month         text not null,                       -- ej. "2026-07"
  week          smallint not null default 1,         -- 1..5
  day           text,                                -- ej. "Lunes"
  date          date,                                -- fecha específica (opcional)
  order_num     integer,                             -- número de reel / orden
  title         text not null default '',            -- título / gancho corto
  category      reel_category not null default 'Storytelling',
  hook          text,                                -- hook / audio (0-3s)
  development   text,                                -- desarrollo / guion completo
  visual_notes  text,                                -- notas visuales (opcional)
  cta_video     text,                                -- CTA en video
  cta_caption   text,                                -- CTA en caption
  status        reel_status not null default 'idea',
  published_ig  boolean not null default false,
  published_tiktok boolean not null default false,
  notes         text,                                -- notas internas (opcional)
  created_by    text,                                -- email del creador
  updated_by    text,                                -- email de quien editó último
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists reels_month_idx on public.reels (month);
create index if not exists reels_status_idx on public.reels (status);

-- --- Tabla: metrics (métricas importadas) --------------------------------
create table if not exists public.metrics (
  id               uuid primary key default gen_random_uuid(),
  reel_id          uuid references public.reels (id) on delete set null,  -- nullable si no se pudo matchear
  platform         metric_platform not null default 'ig',
  month            text not null,
  reach            integer not null default 0,
  interactions     integer not null default 0,
  followers_gained integer not null default 0,
  raw_source_row   jsonb,                            -- fila original del export (trazabilidad)
  created_at       timestamptz not null default now()
);

create index if not exists metrics_month_idx on public.metrics (month);
create index if not exists metrics_reel_idx on public.metrics (reel_id);

-- --- Tabla: monthly_reports (informes generados) -------------------------
create table if not exists public.monthly_reports (
  id              uuid primary key default gen_random_uuid(),
  month           text not null,
  summary         text,                              -- texto generado (narrativa)
  recommendations jsonb,                             -- array de recomendaciones
  stats           jsonb,                             -- números calculados (deterministas)
  generated_by    text,                              -- email de quien lo generó
  generated_at    timestamptz not null default now()
);

create index if not exists monthly_reports_month_idx on public.monthly_reports (month);

-- --- updated_at automático en reels --------------------------------------
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists reels_set_updated_at on public.reels;
create trigger reels_set_updated_at
  before update on public.reels
  for each row execute function public.set_updated_at();

-- ==========================================================================
-- Row Level Security
-- Regla del PRD: los 2 usuarios comparten TODA la data (no multi-tenant).
-- Cualquier usuario autenticado puede leer/escribir todo.
-- ==========================================================================
alter table public.reels enable row level security;
alter table public.metrics enable row level security;
alter table public.monthly_reports enable row level security;

drop policy if exists "authenticated full access" on public.reels;
create policy "authenticated full access" on public.reels
  for all to authenticated using (true) with check (true);

drop policy if exists "authenticated full access" on public.metrics;
create policy "authenticated full access" on public.metrics
  for all to authenticated using (true) with check (true);

drop policy if exists "authenticated full access" on public.monthly_reports;
create policy "authenticated full access" on public.monthly_reports
  for all to authenticated using (true) with check (true);
