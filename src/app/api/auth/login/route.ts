import { NextResponse } from "next/server";
import { SESSION_COOKIE, SESSION_MAX_AGE, getCredenciales, sessionToken, safeEqual } from "@/lib/auth";

// Límite de intentos fallidos por IP (en memoria: frena ataques por fuerza bruta)
const MAX_FALLOS = 5;
const VENTANA_MS = 15 * 60 * 1000;
const fallos = new Map<string, { count: number; desde: number }>();

const getIp = (request: Request) =>
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() || request.headers.get("x-real-ip") || "local";

export async function POST(request: Request) {
    const ip = getIp(request);
    const registro = fallos.get(ip);
    if (registro && Date.now() - registro.desde < VENTANA_MS && registro.count >= MAX_FALLOS) {
        return NextResponse.json(
            { error: "Demasiados intentos fallidos. Espera 15 minutos e inténtalo de nuevo." },
            { status: 429 }
        );
    }

    const { user, password } = getCredenciales();
    if (!user || !password) {
        return NextResponse.json(
            { error: "El acceso no está configurado (faltan APP_USER / APP_PASSWORD en el servidor)." },
            { status: 500 }
        );
    }

    const body = await request.json().catch(() => ({}));
    const okUser = safeEqual(String(body.usuario ?? "").trim().toLowerCase(), user.toLowerCase());
    const okPass = safeEqual(String(body.password ?? ""), password);

    if (!okUser || !okPass) {
        const r = registro && Date.now() - registro.desde < VENTANA_MS ? registro : { count: 0, desde: Date.now() };
        fallos.set(ip, { count: r.count + 1, desde: r.desde });
        await new Promise(r => setTimeout(r, 600)); // frena intentos por fuerza bruta
        return NextResponse.json({ error: "Usuario o contraseña incorrectos." }, { status: 401 });
    }

    fallos.delete(ip);
    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE, await sessionToken(user, password), {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: SESSION_MAX_AGE,
    });
    return res;
}
