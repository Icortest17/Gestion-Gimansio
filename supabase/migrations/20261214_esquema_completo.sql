-- ============================================================================
-- Indesport Contabilidad — esquema completo de la base de datos
-- Pegar entero en Supabase → SQL Editor → Run. Se puede ejecutar varias veces.
-- ============================================================================

-- 1. TABLAS -------------------------------------------------------------------

create table if not exists public.disciplinas (
  id          uuid primary key default gen_random_uuid(),
  nombre      text not null,
  created_at  timestamptz default now()
);
create unique index if not exists disciplinas_nombre_key on public.disciplinas (lower(nombre));

create table if not exists public.entrenadores (
  id                   uuid primary key default gen_random_uuid(),
  nombre               text not null,
  porcentaje_comision  numeric default 50 check (porcentaje_comision between 0 and 100),
  fecha_alta           timestamptz default now()
);
alter table public.entrenadores alter column porcentaje_comision set default 50;  -- comisión estándar: 50 %

create table if not exists public.perfiles_alumnos (
  id                   uuid primary key default gen_random_uuid(),
  nombre_completo      text not null,
  telefono             text,
  disciplina           text not null,
  entrenador_asignado  text not null default '',
  entrenador_id        uuid references public.entrenadores(id) on delete set null,
  precio_mensual       numeric not null check (precio_mensual >= 0),
  fecha_ingreso        date default current_date,
  fecha_baja           date,
  es_recurrente        boolean default true,
  activo               boolean default true
);
create index if not exists perfiles_alumnos_entrenador_idx on public.perfiles_alumnos (entrenador_id);

create table if not exists public.registro_pagos (
  id                   uuid primary key default gen_random_uuid(),
  alumno_id            uuid references public.perfiles_alumnos(id) on delete cascade,
  fecha_pago           date default current_date,
  mes_correspondiente  text not null,           -- formato "Diciembre 2026"
  monto                numeric not null check (monto >= 0)
);
create index if not exists registro_pagos_mes_idx    on public.registro_pagos (mes_correspondiente);
create index if not exists registro_pagos_alumno_idx on public.registro_pagos (alumno_id);
-- Un único cobro por alumno y mes (evita cobros duplicados)
create unique index if not exists registro_pagos_alumno_mes_key on public.registro_pagos (alumno_id, mes_correspondiente);

create table if not exists public.gastos_fijos (
  id           uuid primary key default gen_random_uuid(),
  descripcion  text not null,
  monto        numeric not null check (monto >= 0),
  categoria    text not null,
  activo       boolean default true,
  created_at   timestamptz default now()
);

create table if not exists public.gastos (
  id              uuid primary key default gen_random_uuid(),
  descripcion     text not null,
  monto           numeric not null,
  categoria       text,
  fecha_gasto     date default current_date,
  origen_fijo_id  uuid references public.gastos_fijos(id) on delete set null
);
create index if not exists gastos_fecha_idx on public.gastos (fecha_gasto);

create table if not exists public.contactos (
  id                 uuid primary key default gen_random_uuid(),
  nombre_completo    text not null unique,      -- necesario para el upsert de la agenda
  telefono           text,
  fecha_ultimo_pago  date,
  created_at         timestamptz default now()
);

create table if not exists public.registro_automatizacion (
  "mes_año"     text primary key,               -- bloquea la automatización a 1 vez por mes
  procesado_en  timestamptz default now()
);

-- 2. DATOS INICIALES ----------------------------------------------------------

insert into public.disciplinas (nombre)
select 'Taekwondo ITF'
where not exists (select 1 from public.disciplinas where lower(nombre) = lower('Taekwondo ITF'));

-- 3. SEGURIDAD ----------------------------------------------------------------
-- Nadie accede con la clave pública; solo el servidor de la app (clave secreta).
-- La clave secreta (service_role) ignora RLS, así que no hacen falta políticas.

do $$
declare t text;
begin
  foreach t in array array['contactos','disciplinas','entrenadores','gastos','gastos_fijos',
                           'perfiles_alumnos','registro_automatizacion','registro_pagos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
    execute format('grant all on table public.%I to service_role', t);
  end loop;
end $$;

-- Recarga el caché de la API para que vea las tablas nuevas al momento
notify pgrst, 'reload schema';

-- 4. COMPROBACIÓN: debe listar las 8 tablas con rls = true --------------------
select c.relname as tabla, c.relrowsecurity as rls
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
  and c.relname in ('contactos','disciplinas','entrenadores','gastos','gastos_fijos',
                    'perfiles_alumnos','registro_automatizacion','registro_pagos')
order by 1;
