"use client";

import { useState } from "react";
import { ShieldCheck, Loader2, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function LoginPage() {
    const [usuario, setUsuario] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setLoading(true);
        setError(null);
        try {
            const res = await fetch("/api/auth/login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ usuario, password }),
            });
            if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                setError(data.error || "No se pudo iniciar sesión.");
                return;
            }
            const next = new URLSearchParams(window.location.search).get("next");
            window.location.href = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
        } catch {
            setError("Error de conexión. Inténtalo de nuevo.");
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0a0a0a] p-4">
            <form onSubmit={handleSubmit} className="w-full max-w-sm space-y-6 rounded-2xl border border-zinc-900 bg-black p-8 shadow-2xl">
                <div className="flex items-center gap-3">
                    <div className="h-12 w-12 bg-rose-600 rounded-xl flex items-center justify-center shadow-lg shadow-rose-600/20">
                        <ShieldCheck className="text-white h-7 w-7" />
                    </div>
                    <div>
                        <h1 className="text-white text-xl font-bold leading-tight uppercase tracking-tighter">Indesport</h1>
                        <span className="text-rose-500 text-[10px] uppercase font-bold tracking-[0.2em] block">Contabilidad</span>
                    </div>
                </div>

                <div className="space-y-2">
                    <Label htmlFor="usuario" className="text-zinc-300">Usuario</Label>
                    <Input id="usuario" autoComplete="username" required autoFocus
                        value={usuario} onChange={e => setUsuario(e.target.value)}
                        className="bg-zinc-950 border-zinc-800 text-white" />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="password" className="text-zinc-300">Contraseña</Label>
                    <Input id="password" type="password" autoComplete="current-password" required
                        value={password} onChange={e => setPassword(e.target.value)}
                        className="bg-zinc-950 border-zinc-800 text-white" />
                </div>

                {error && <p className="text-sm text-rose-500">{error}</p>}

                <Button type="submit" disabled={loading} className="w-full bg-rose-600 hover:bg-rose-700 text-white">
                    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <><LogIn className="mr-2 h-4 w-4" /> Entrar</>}
                </Button>
            </form>
        </div>
    );
}
