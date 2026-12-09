import { NextResponse } from "next/server";
import { SESSION_COOKIE, SESSION_MAX_AGE, getCredenciales, sessionToken, safeEqual } from "@/lib/auth";

export async function POST(request: Request) {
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
        await new Promise(r => setTimeout(r, 600)); // frena intentos por fuerza bruta
        return NextResponse.json({ error: "Usuario o contraseña incorrectos." }, { status: 401 });
    }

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
