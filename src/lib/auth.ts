export const SESSION_COOKIE = "indesport_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 días

export const getCredenciales = () => ({
    user: process.env.APP_USER || "",
    password: process.env.APP_PASSWORD || "",
});

/**
 * Token de sesión: HMAC-SHA256 de las credenciales con un secreto del servidor.
 * Si se cambia la contraseña o SESSION_SECRET, todas las sesiones abiertas caducan.
 */
export async function sessionToken(user: string, password: string) {
    const enc = new TextEncoder();
    const secret = process.env.SESSION_SECRET || `indesport-session:${password}`;
    const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const sig = await crypto.subtle.sign("HMAC", key, enc.encode(`${user.toLowerCase()}:${password}`));
    return Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, "0")).join("");
}

/** Comparación en tiempo constante para no filtrar información por tiempos de respuesta. */
export function safeEqual(a: string, b: string) {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
}
