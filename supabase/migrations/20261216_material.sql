-- Venta de material (guantes, vendas, bucales...)
-- Ejecutar a mano en el SQL Editor de Supabase. Es idempotente: se puede lanzar más de una vez.

-- 1. Catálogo de productos con su precio de venta habitual
create table if not exists public.productos_material (
    id uuid primary key default gen_random_uuid(),
    nombre text not null unique,
    precio numeric(10,2) not null default 0 check (precio >= 0),
    activo boolean not null default true,
    created_at timestamptz not null default now()
);

insert into public.productos_material (nombre, precio) values
    ('Guantes', 0),
    ('Vendas', 0),
    ('Bucales', 0)
on conflict (nombre) do nothing;

-- 2. Ventas. Se guarda el nombre y el precio aplicado en cada venta, para que
--    cambiar el precio del catálogo no altere las ventas ya registradas.
create table if not exists public.ventas_material (
    id uuid primary key default gen_random_uuid(),
    producto_id uuid references public.productos_material(id) on delete set null,
    producto text not null,
    cantidad integer not null default 1 check (cantidad > 0),
    precio_unitario numeric(10,2) not null check (precio_unitario >= 0),
    total numeric(10,2) generated always as (cantidad * precio_unitario) stored,
    comprador text,
    fecha_venta date not null default current_date,
    created_at timestamptz not null default now()
);

create index if not exists ventas_material_fecha_idx on public.ventas_material (fecha_venta);

-- 3. Seguridad: igual que el resto de tablas, solo accesible desde el servidor de la app
alter table public.productos_material enable row level security;
alter table public.ventas_material enable row level security;
revoke all on public.productos_material from anon, authenticated;
revoke all on public.ventas_material from anon, authenticated;
grant all on public.productos_material to service_role;
grant all on public.ventas_material to service_role;

notify pgrst, 'reload schema';
