# Indesport Contabilidad

Aplicación de gestión económica del gimnasio Indesport (Next.js 16 + Supabase, desplegada en Vercel).

## Módulos

| Ruta | Qué hace |
|------|----------|
| `/` Dashboard | Alumnos del mes, cobros (pagado/pendiente), KPIs de ingresos, gastos y beneficio. Automatiza gastos fijos y sueldos (comisiones) de cada mes. |
| `/equipo` | Entrenadores con % de comisión y sueldo proyectado; alta/baja de disciplinas. |
| `/gastos` | Gastos del mes, gastos fijos recurrentes y exportación CSV. |
| `/agenda` | Agenda histórica de contactos (se sincroniza sola con los alumnos). |
| `/historial` | Evolución mensual ingresos vs gastos y beneficio neto. |
| `/material` | Venta de material (guantes, vendas, bucales…) con precio editable por producto y por venta. Suma a los ingresos del mes, no a los sueldos. |
| `/wiki` | Wiki de disciplinas con fichas técnicas (incluye **Taekwondo ITF**). |
| `/login` | Acceso protegido con usuario y contraseña. |

## Variables de entorno

| Variable | Uso |
|----------|-----|
| `SUPABASE_URL` | URL del proyecto de Supabase (solo servidor). |
| `SUPABASE_SERVICE_ROLE_KEY` | Clave secreta de Supabase (solo servidor). El navegador nunca la ve: todas las consultas pasan por `/api/db`, que exige sesión. |
| `SUPABASE_ANON_KEY` | Clave pública, solo como respaldo si falta la secreta. |
| `APP_USER` / `APP_PASSWORD` | Credenciales de acceso a la app. Si faltan, nadie puede entrar. Cambiar la contraseña cierra todas las sesiones. |

## Disciplinas de la Wiki

Las fichas viven en `src/lib/disciplinas-catalogo.ts`. Si una disciplina del catálogo no existe en la tabla
`disciplinas`, la app la crea automáticamente la primera vez que se abre (una sola vez por navegador).
La base de datos se crea con `supabase/migrations/20261214_esquema_completo.sql` (tablas, Taekwondo ITF y seguridad RLS). La venta de material necesita además `supabase/migrations/20261216_material.sql`.

## Desarrollo

```bash
npm ci
npm run dev
```
