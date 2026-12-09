export const SESSION_COOKIE = "indesport_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 días

export const getCredenciales = () => ({
    user: process.env.APP_USER || "",
    password: process.env.APP_PASSWORD || "",
});

/** Token de sesión derivado de las credenciales: si se cambia la contraseña, todas las sesiones caducan. */
export async function sessionToken(user: string, password: string) {
    const data = new TextEncoder().encode(`indesport:${user}:${password}`);
    const hash = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, "0")).join("");
}

/** Comparación en tiempo constante para no filtrar información por tiempos de respuesta. */
export function safeEqual(a: string, b: string) {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
}
