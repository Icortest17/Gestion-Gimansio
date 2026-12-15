-- ============================================================================
-- Impide registrar dos cobros del mismo alumno para el mismo mes.
-- Pegar en Supabase → SQL Editor → Run. Se puede ejecutar varias veces.
-- ============================================================================

-- 1. Si ya hubiera duplicados, conserva el primer cobro de cada alumno/mes y borra el resto
delete from public.registro_pagos p
using public.registro_pagos q
where p.alumno_id = q.alumno_id
  and p.mes_correspondiente = q.mes_correspondiente
  and p.ctid > q.ctid;

-- 2. Regla en la base de datos: un único cobro por alumno y mes
create unique index if not exists registro_pagos_alumno_mes_key
  on public.registro_pagos (alumno_id, mes_correspondiente);

-- 3. Comprobación: debe devolver una fila con el índice
select indexname from pg_indexes where indexname = 'registro_pagos_alumno_mes_key';
