-- =============================================================================
-- QUARTO STUDIO - SUPABASE POSTGRESQL SCHEMA
-- Ejecuta este archivo completo en: Supabase Dashboard -> SQL Editor -> New Query
-- =============================================================================

-- 1. Extension necesaria para evitar reservas solapadas a nivel de base de datos
create extension if not exists btree_gist;

-- 2. Tabla principal de reservas (cada fila representa un bloque reservado en el calendario)
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  booking_code text not null,
  service_category text not null check (service_category in ('rental', 'podcast')),
  plan_id text not null,
  plan_name text not null,
  billing_unit text not null check (billing_unit in ('hour', 'month')),
  booking_date date not null,
  start_minute integer not null check (start_minute >= 510 and start_minute < 1200),
  end_minute integer not null check (end_minute > start_minute and end_minute <= 1200),
  duration_hours integer not null check (duration_hours >= 1 and duration_hours <= 12),
  session_index integer not null default 1,
  total_sessions integer not null default 1,
  addons jsonb not null default '[]'::jsonb,
  subtotal_rd integer not null check (subtotal_rd >= 0),
  customer_name text not null,
  customer_phone text not null,
  customer_email text not null,
  notes text not null default '',
  status text not null default 'pending_deposit'
    check (status in ('pending_deposit', 'confirmed', 'cancelled')),
  notified_at timestamptz,
  created_at timestamptz not null default now()
);

-- Migracion segura si la tabla ya existia antes de agregar notified_at
alter table public.bookings
  add column if not exists notified_at timestamptz;

-- 3. Restriccion anti-doble reserva:
-- Garantiza atomicamente que nunca existan dos reservas activas solapadas el mismo dia.
alter table public.bookings
  drop constraint if exists bookings_no_overlap;

alter table public.bookings
  add constraint bookings_no_overlap
  exclude using gist (
    booking_date with =,
    int4range(start_minute, end_minute, '[)') with &&
  )
  where (status <> 'cancelled');

create index if not exists idx_bookings_date_status
  on public.bookings (booking_date, status);

create index if not exists idx_bookings_code
  on public.bookings (booking_code);

-- 4. Seguridad (Row Level Security):
-- Los clientes publicos NO pueden leer correos ni telefonos de otras reservas.
-- El administrador autenticado (Supabase Auth) si puede consultar/actualizar reservas.
alter table public.bookings enable row level security;

drop policy if exists "deny_public_select" on public.bookings;
create policy "deny_public_select"
  on public.bookings
  for select
  to anon
  using (false);

drop policy if exists "allow_admin_manage_bookings" on public.bookings;
create policy "allow_admin_manage_bookings"
  on public.bookings
  for all
  to authenticated
  using (true)
  with check (true);

-- 4.1 Tabla de fechas y horarios bloqueados por el administrador
create table if not exists public.blocked_dates (
  id uuid primary key default gen_random_uuid(),
  block_date date not null,
  start_minute integer not null default 510 check (start_minute >= 510 and start_minute < 1200),
  end_minute integer not null default 1200 check (end_minute > start_minute and end_minute <= 1200),
  full_day boolean not null default true,
  reason text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_blocked_dates_date
  on public.blocked_dates (block_date);

alter table public.blocked_dates enable row level security;

drop policy if exists "deny_anon_blocked_dates" on public.blocked_dates;
create policy "deny_anon_blocked_dates"
  on public.blocked_dates
  for select
  to anon
  using (false);

drop policy if exists "allow_admin_manage_blocked_dates" on public.blocked_dates;
create policy "allow_admin_manage_blocked_dates"
  on public.blocked_dates
  for all
  to authenticated
  using (true)
  with check (true);

-- 5. Funcion RPC publica: devuelve SOLO los bloques ocupados (reservas + bloqueos del estudio)
create or replace function public.get_booked_slots(
  p_start_date date,
  p_end_date date
)
returns table (
  booking_date date,
  start_minute integer,
  end_minute integer
)
language sql
security definer
set search_path = public
as $$
  select b.booking_date, b.start_minute, b.end_minute
  from public.bookings b
  where b.booking_date between p_start_date and p_end_date
    and b.status <> 'cancelled'
  union all
  select
    d.block_date as booking_date,
    case when d.full_day then 510 else d.start_minute end as start_minute,
    case when d.full_day then 1200 else d.end_minute end as end_minute
  from public.blocked_dates d
  where d.block_date between p_start_date and p_end_date
  order by 1 asc, 2 asc;
$$;

grant execute on function public.get_booked_slots(date, date) to anon, authenticated;

-- 6. Funcion RPC atomica para crear reservas:
--    p_sessions es un arreglo JSON de objetos:
--    [{ "booking_date": "2026-12-17", "start_minute": 600, "end_minute": 660 }, ...]
--    Permite que las membresias mensuales elijan dias y horas distintas en cada semana,
--    forzando exactamente 1 sesion por semana calendario.
drop function if exists public.create_booking_batch(
  text, text, text, text, text, date[], integer, integer, integer, jsonb, integer, text, text, text, text
);

create or replace function public.create_booking_batch(
  p_booking_code text,
  p_service_category text,
  p_plan_id text,
  p_plan_name text,
  p_billing_unit text,
  p_sessions jsonb,
  p_duration_hours integer,
  p_addons jsonb,
  p_subtotal_rd integer,
  p_customer_name text,
  p_customer_phone text,
  p_customer_email text,
  p_notes text default ''
)
returns setof public.bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session jsonb;
  v_date date;
  v_start integer;
  v_end integer;
  v_idx integer := 0;
  v_total integer := jsonb_array_length(p_sessions);
  v_dow integer;
  v_week_start date;
  v_seen_weeks date[] := array[]::date[];
begin
  if v_total is null or v_total < 1 or v_total > 4 then
    raise exception 'Cantidad de sesiones invalida.';
  end if;

  if p_billing_unit = 'month' and v_total <> 4 then
    raise exception 'Los planes mensuales requieren exactamente 4 sesiones (1 por semana calendario).';
  end if;

  for v_session in select * from jsonb_array_elements(p_sessions) loop
    v_idx := v_idx + 1;
    v_date := (v_session->>'booking_date')::date;
    v_start := (v_session->>'start_minute')::integer;
    v_end := (v_session->>'end_minute')::integer;
    v_dow := extract(dow from v_date)::integer;

    -- Domingo cerrado
    if v_dow = 0 then
      raise exception 'El estudio permanece cerrado los domingos.';
    end if;

    -- Validar 1 sesion por semana calendario en planes mensuales
    if p_billing_unit = 'month' then
      v_week_start := date_trunc('week', v_date::timestamp)::date;
      if v_week_start = any(v_seen_weeks) then
        raise exception 'En planes mensuales solo se permite 1 sesion por semana calendario.';
      end if;
      v_seen_weeks := array_append(v_seen_weeks, v_week_start);
    end if;

    -- Las sesiones se reservan con al menos 12 horas de anticipacion
    -- (hora local de Santo Domingo, UTC-4).
    if (
      ((v_date + make_interval(mins => v_start)) at time zone 'America/Santo_Domingo')
      < (now() + interval '12 hours')
    ) then
      raise exception 'Las sesiones se reservan con al menos 12 horas de anticipación.';
    end if;

    -- Validar horarios de Quarto Studio:
    -- Lunes a Viernes: 8:30 (510) - 20:00 (1200)
    -- Sabados: 9:00 (540) - 17:00 (1020)
    if v_dow = 6 then
      if v_start < 540 or v_end > 1020 then
        raise exception 'Horario fuera de atencion de sabados (9:00 AM - 5:00 PM).';
      end if;
    else
      if v_start < 510 or v_end > 1200 then
        raise exception 'Horario fuera de atencion de lunes a viernes (8:30 AM - 8:00 PM).';
      end if;
    end if;

    -- Validar que no choque con fechas/horarios bloqueados por el administrador
    if exists (
      select 1
      from public.blocked_dates d
      where d.block_date = v_date
        and (
          d.full_day = true
          or int4range(d.start_minute, d.end_minute, '[)') && int4range(v_start, v_end, '[)')
        )
    ) then
      raise exception 'Esta fecha u horario no está disponible (bloqueado por el estudio).';
    end if;

    return query
    insert into public.bookings (
      booking_code,
      service_category,
      plan_id,
      plan_name,
      billing_unit,
      booking_date,
      start_minute,
      end_minute,
      duration_hours,
      session_index,
      total_sessions,
      addons,
      subtotal_rd,
      customer_name,
      customer_phone,
      customer_email,
      notes,
      status
    )
    values (
      p_booking_code,
      p_service_category,
      p_plan_id,
      p_plan_name,
      p_billing_unit,
      v_date,
      v_start,
      v_end,
      p_duration_hours,
      v_idx,
      v_total,
      coalesce(p_addons, '[]'::jsonb),
      p_subtotal_rd,
      p_customer_name,
      p_customer_phone,
      p_customer_email,
      coalesce(p_notes, ''),
      'pending_deposit'
    )
    returning *;
  end loop;
end;
$$;

grant execute on function public.create_booking_batch(
  text, text, text, text, text, jsonb, integer, jsonb, integer, text, text, text, text
) to anon, authenticated;

-- =============================================================================
-- 7. CACHE DEL FEED DE INSTAGRAM (@elquartostudio)
-- Alimentado automaticamente por la Edge Function: supabase/functions/instagram-feed
-- =============================================================================

-- 7.1 Publicaciones cacheadas (lectura publica para la app web/iOS/Android)
create table if not exists public.instagram_posts (
  id text primary key,
  media_type text not null check (media_type in ('IMAGE', 'VIDEO', 'CAROUSEL_ALBUM')),
  media_product_type text not null default 'FEED',
  image_url text not null,
  permalink text not null,
  caption text not null default '',
  published_at timestamptz not null,
  fetched_at timestamptz not null default now()
);

create index if not exists idx_instagram_posts_published_at
  on public.instagram_posts (published_at desc);

alter table public.instagram_posts enable row level security;

drop policy if exists "allow_public_read_instagram_posts" on public.instagram_posts;
create policy "allow_public_read_instagram_posts"
  on public.instagram_posts
  for select
  to anon, authenticated
  using (true);

-- 7.2 Metadatos publicos de sincronizacion (sin secretos)
create table if not exists public.instagram_sync_meta (
  id text primary key default 'default',
  username text not null default 'elquartostudio',
  last_synced_at timestamptz not null default now()
);

alter table public.instagram_sync_meta enable row level security;

drop policy if exists "allow_public_read_instagram_sync_meta" on public.instagram_sync_meta;
create policy "allow_public_read_instagram_sync_meta"
  on public.instagram_sync_meta
  for select
  to anon, authenticated
  using (true);

-- 7.3 Estado privado del token de larga duracion (solo accesible por service_role)
-- Permite que la Edge Function renueve automaticamente el token de 60 dias de Meta.
create table if not exists public.instagram_token_state (
  id text primary key default 'default',
  access_token text not null,
  refreshed_at timestamptz not null default now(),
  expires_at timestamptz
);

alter table public.instagram_token_state enable row level security;

drop policy if exists "deny_public_instagram_token_state" on public.instagram_token_state;
create policy "deny_public_instagram_token_state"
  on public.instagram_token_state
  for all
  to anon, authenticated
  using (false)
  with check (false);

-- =============================================================================
-- 8. PANEL DE ADMINISTRACION (/admin): PRECIOS, DESCUENTOS, IMAGENES Y PROMOS
-- =============================================================================

-- 8.1 Cambios de precio / descuentos en planes (sobreescriben los valores base)
create table if not exists public.plan_overrides (
  plan_id text primary key,
  price_rd integer not null check (price_rd >= 0),
  original_price_rd integer check (original_price_rd is null or original_price_rd >= 0),
  badge text,
  hidden boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.plan_overrides
  add column if not exists hidden boolean not null default false;

alter table public.plan_overrides enable row level security;

drop policy if exists "allow_public_read_plan_overrides" on public.plan_overrides;
create policy "allow_public_read_plan_overrides"
  on public.plan_overrides
  for select
  to anon, authenticated
  using (true);

drop policy if exists "allow_admin_write_plan_overrides" on public.plan_overrides;
create policy "allow_admin_write_plan_overrides"
  on public.plan_overrides
  for all
  to authenticated
  using (true)
  with check (true);

-- 8.2 Cambios de precio / descuentos en adicionales
create table if not exists public.addon_overrides (
  addon_id text primary key,
  price_rd integer not null check (price_rd >= 0),
  original_price_rd integer check (original_price_rd is null or original_price_rd >= 0),
  hidden boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.addon_overrides
  add column if not exists hidden boolean not null default false;

alter table public.addon_overrides enable row level security;

drop policy if exists "allow_public_read_addon_overrides" on public.addon_overrides;
create policy "allow_public_read_addon_overrides"
  on public.addon_overrides
  for select
  to anon, authenticated
  using (true);

drop policy if exists "allow_admin_write_addon_overrides" on public.addon_overrides;
create policy "allow_admin_write_addon_overrides"
  on public.addon_overrides
  for all
  to authenticated
  using (true)
  with check (true);

-- 8.2b Tarifas personalizadas creadas desde /admin (por hora o mensuales solo WhatsApp)
create table if not exists public.custom_plans (
  id text primary key,
  category text not null check (category in ('rental', 'podcast')),
  name text not null,
  tagline text not null default '',
  price_rd integer not null check (price_rd >= 0),
  original_price_rd integer check (original_price_rd is null or original_price_rd >= 0),
  billing_unit text not null check (billing_unit in ('hour', 'month')),
  min_hours integer not null default 1 check (min_hours >= 1 and min_hours <= 12),
  max_hours integer not null default 8 check (max_hours >= 1 and max_hours <= 12),
  includes jsonb not null default '[]'::jsonb,
  badge text,
  accent_color text not null default '#45b6a4',
  created_at timestamptz not null default now()
);

alter table public.custom_plans enable row level security;

drop policy if exists "allow_public_read_custom_plans" on public.custom_plans;
create policy "allow_public_read_custom_plans"
  on public.custom_plans
  for select
  to anon, authenticated
  using (true);

drop policy if exists "allow_admin_write_custom_plans" on public.custom_plans;
create policy "allow_admin_write_custom_plans"
  on public.custom_plans
  for all
  to authenticated
  using (true)
  with check (true);

-- 8.2c Adicionales personalizados creados desde /admin
create table if not exists public.custom_addons (
  id text primary key,
  name text not null,
  price_rd integer not null check (price_rd >= 0),
  original_price_rd integer check (original_price_rd is null or original_price_rd >= 0),
  charge_type text not null check (charge_type in ('hourly', 'flat')),
  note text not null default '',
  created_at timestamptz not null default now()
);

alter table public.custom_addons enable row level security;

drop policy if exists "allow_public_read_custom_addons" on public.custom_addons;
create policy "allow_public_read_custom_addons"
  on public.custom_addons
  for select
  to anon, authenticated
  using (true);

drop policy if exists "allow_admin_write_custom_addons" on public.custom_addons;
create policy "allow_admin_write_custom_addons"
  on public.custom_addons
  for all
  to authenticated
  using (true)
  with check (true);

-- 8.3 Imagenes editables del sitio y banner promocional opcional de eventos
create table if not exists public.site_images (
  slot_key text primary key,
  image_url text not null default '',
  title text not null default '',
  subtitle text not null default '',
  cta_label text not null default '',
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.site_images enable row level security;

drop policy if exists "allow_public_read_site_images" on public.site_images;
create policy "allow_public_read_site_images"
  on public.site_images
  for select
  to anon, authenticated
  using (true);

drop policy if exists "allow_admin_write_site_images" on public.site_images;
create policy "allow_admin_write_site_images"
  on public.site_images
  for all
  to authenticated
  using (true)
  with check (true);

-- 8.3b Fotos adicionales de la galeria "El Espacio" creadas desde /admin
create table if not exists public.custom_space_photos (
  id text primary key,
  title text not null,
  area text not null default '',
  tag text not null check (tag in ('all', 'ciclorama', 'estudio', 'podcast', 'lounge')),
  description text not null default '',
  image_url text not null,
  created_at timestamptz not null default now()
);

alter table public.custom_space_photos enable row level security;

drop policy if exists "allow_public_read_custom_space_photos" on public.custom_space_photos;
create policy "allow_public_read_custom_space_photos"
  on public.custom_space_photos
  for select
  to anon, authenticated
  using (true);

drop policy if exists "allow_admin_write_custom_space_photos" on public.custom_space_photos;
create policy "allow_admin_write_custom_space_photos"
  on public.custom_space_photos
  for all
  to authenticated
  using (true)
  with check (true);

-- 8.4 Bucket publico en Supabase Storage para subir imagenes desde /admin
insert into storage.buckets (id, name, public)
values ('studio-media', 'studio-media', true)
on conflict (id) do update set public = true;

drop policy if exists "allow_public_read_studio_media" on storage.objects;
create policy "allow_public_read_studio_media"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'studio-media');

drop policy if exists "allow_admin_upload_studio_media" on storage.objects;
create policy "allow_admin_upload_studio_media"
  on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'studio-media');

drop policy if exists "allow_admin_update_studio_media" on storage.objects;
create policy "allow_admin_update_studio_media"
  on storage.objects
  for update
  to authenticated
  using (bucket_id = 'studio-media')
  with check (bucket_id = 'studio-media');

drop policy if exists "allow_admin_delete_studio_media" on storage.objects;
create policy "allow_admin_delete_studio_media"
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'studio-media');

