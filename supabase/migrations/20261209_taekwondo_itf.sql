-- Alta de la disciplina Taekwondo ITF (idempotente).
-- La app también la crea automáticamente la primera vez que se abre,
-- pero este script permite hacerlo directamente desde el SQL Editor de Supabase.
insert into public.disciplinas (nombre)
select 'Taekwondo ITF'
where not exists (
  select 1 from public.disciplinas where lower(nombre) = lower('Taekwondo ITF')
);
