import { createClient } from '@supabase/supabase-js'
import { Database } from '../types/database.types'

/**
 * El navegador NUNCA habla directamente con Supabase ni conoce sus claves.
 * Todas las consultas van a /api/db (mismo dominio), que comprueba la sesión
 * y las reenvía a Supabase desde el servidor con la clave guardada allí.
 */
const baseUrl =
    typeof window !== 'undefined'
        ? `${window.location.origin}/api/db`
        : 'http://localhost/api/db' // solo se usa durante el build/prerender

export const supabase = createClient<Database>(baseUrl, 'proxied-by-server', {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
})
