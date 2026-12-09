import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, getCredenciales, sessionToken, safeEqual } from "@/lib/auth";

const RUTAS_PUBLICAS = ["/login", "/api/auth/login"];

export async function proxy(request: NextRequest) {
    const { pathname } = request.nextUrl;
    if (RUTAS_PUBLICAS.includes(pathname)) return NextResponse.next();

    const { user, password } = getCredenciales();
    const cookie = request.cookies.get(SESSION_COOKIE)?.value;

    if (user && password && cookie && safeEqual(cookie, await sessionToken(user, password))) {
        return NextResponse.next();
    }

    if (pathname.startsWith("/api/")) {
        return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = pathname !== "/" ? `?next=${encodeURIComponent(pathname)}` : "";
    return NextResponse.redirect(url);
}

export const config = {
    matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
