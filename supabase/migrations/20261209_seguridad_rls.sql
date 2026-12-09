-- ============================================================================
-- Cierre de la base de datos al acceso público (clave "anon").
-- EJECUTAR SOLO DESPUÉS de añadir SUPABASE_SERVICE_ROLE_KEY en Vercel y
-- desplegar la versión con el proxy /api/db; si no, la app dejará de ver datos.
-- ============================================================================
do $$
declare t text;
begin
  foreach t in array array[
    'contactos','disciplinas','entrenadores','gastos','gastos_fijos',
    'perfiles_alumnos','registro_automatizacion','registro_pagos'
  ] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Borra las políticas actuales de estas tablas (la service_role ignora RLS y no las necesita)
do $$
declare r record;
begin
  for r in
    select policyname, tablename from pg_policies
    where schemaname = 'public' and tablename in (
      'contactos','disciplinas','entrenadores','gastos','gastos_fijos',
      'perfiles_alumnos','registro_automatizacion','registro_pagos')
  loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

-- Quita también los privilegios directos de los roles públicos
revoke all on table
  public.contactos, public.disciplinas, public.entrenadores, public.gastos, public.gastos_fijos,
  public.perfiles_alumnos, public.registro_automatizacion, public.registro_pagos
from anon, authenticated;
