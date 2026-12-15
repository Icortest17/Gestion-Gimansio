import { type NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE, getCredenciales, sessionToken, safeEqual } from "@/lib/auth";

/** Tablas a las que la app puede acceder. Cualquier otra ruta se rechaza. */
const TABLAS_PERMITIDAS = new Set([
    "contactos",
    "disciplinas",
    "entrenadores",
    "gastos",
    "gastos_fijos",
    "perfiles_alumnos",
    "productos_material",
    "registro_automatizacion",
    "registro_pagos",
    "ventas_material",
]);

/** Cabeceras de PostgREST que se reenvían tal cual. */
const CABECERAS_REENVIADAS = ["accept", "content-type", "prefer", "range", "range-unit", "accept-profile", "content-profile"];
const CABECERAS_DEVUELTAS = ["content-type", "content-range", "preference-applied", "location"];

const getSupabaseConfig = () => ({
    url: process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "",
    // Preferimos la service role (permite RLS cerrado a "anon"); si no existe, la anon.
    key: process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "",
});

async function handler(request: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
    // 1. Sesión obligatoria (el proxy global ya lo comprueba; aquí se repite por defensa en profundidad)
    const { user, password } = getCredenciales();
    const cookie = (await cookies()).get(SESSION_COOKIE)?.value;
    if (!user || !password || !cookie || !safeEqual(cookie, await sessionToken(user, password))) {
        return NextResponse.json({ message: "No autorizado" }, { status: 401 });
    }

    // 2. Anti-CSRF: las escrituras solo se aceptan desde nuestro propio dominio
    if (request.method !== "GET" && request.method !== "HEAD") {
        const origin = request.headers.get("origin");
        if (origin && origin !== request.nextUrl.origin) {
            return NextResponse.json({ message: "Origen no permitido" }, { status: 403 });
        }
    }

    // 3. Solo tablas conocidas, sin RPC ni otros esquemas
    const { path } = await ctx.params;
    if (path.length !== 1 || !TABLAS_PERMITIDAS.has(path[0])) {
        return NextResponse.json({ message: "Recurso no permitido" }, { status: 404 });
    }

    const { url, key } = getSupabaseConfig();
    if (!url || !key) {
        return NextResponse.json({ message: "Base de datos no configurada en el servidor" }, { status: 500 });
    }

    const headers = new Headers({ apikey: key, Authorization: `Bearer ${key}` });
    for (const h of CABECERAS_REENVIADAS) {
        const v = request.headers.get(h);
        if (v) headers.set(h, v);
    }

    const destino = `${url.replace(/\/$/, "")}/rest/v1/${path[0]}${request.nextUrl.search}`;
    const upstream = await fetch(destino, {
        method: request.method,
        headers,
        body: ["GET", "HEAD"].includes(request.method) ? undefined : await request.text(),
        cache: "no-store",
    });

    const resHeaders = new Headers({ "cache-control": "no-store" });
    for (const h of CABECERAS_DEVUELTAS) {
        const v = upstream.headers.get(h);
        if (v) resHeaders.set(h, v);
    }
    const body = request.method === "HEAD" || upstream.status === 204 ? null : await upstream.text();
    return new NextResponse(body, { status: upstream.status, headers: resHeaders });
}

export { handler as GET, handler as POST, handler as PATCH, handler as DELETE, handler as HEAD };
