"use client";

import { useEffect, useState } from "react";
import { BookOpen, Loader2, Users, Award, Target, Globe, UserCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/lib/supabase";
import { asegurarDisciplinasCatalogo, getFicha, CATALOGO_DISCIPLINAS, normalizarNombre } from "@/lib/disciplinas-catalogo";

type Disciplina = { id: string; nombre: string };

export default function WikiPage() {
    const [disciplinas, setDisciplinas] = useState<Disciplina[]>([]);
    const [alumnosPorDisciplina, setAlumnosPorDisciplina] = useState<Record<string, number>>({});
    const [loading, setLoading] = useState(true);

    async function loadData() {
        const hoy = new Date().toISOString().split("T")[0];

        const [{ data: dData }, { data: aData }] = await Promise.all([
            supabase.from("disciplinas").select("id, nombre").order("nombre"),
            supabase.from("perfiles_alumnos").select("disciplina, fecha_baja"),
        ]);

        let lista = dData || [];
        if (await asegurarDisciplinasCatalogo(lista)) {
            const { data } = await supabase.from("disciplinas").select("id, nombre").order("nombre");
            lista = data || lista;
        }
        // Las fichas del catálogo se muestran siempre, aunque aún no estén en la tabla
        const presentes = new Set(lista.map(d => normalizarNombre(d.nombre)));
        const extra = CATALOGO_DISCIPLINAS
            .filter(f => !presentes.has(normalizarNombre(f.nombre)))
            .map(f => ({ id: `catalogo-${f.nombre}`, nombre: f.nombre }));
        // Primero las disciplinas con ficha, luego el resto por orden alfabético
        setDisciplinas([...lista, ...extra].sort((a, b) =>
            Number(!!getFicha(b.nombre)) - Number(!!getFicha(a.nombre)) || a.nombre.localeCompare(b.nombre)));

        const conteo: Record<string, number> = {};
        (aData || [])
            .filter(a => !a.fecha_baja || a.fecha_baja > hoy)
            .forEach(a => { conteo[a.disciplina] = (conteo[a.disciplina] || 0) + 1; });
        setAlumnosPorDisciplina(conteo);
        setLoading(false);
    }

    useEffect(() => {
        void loadData();
    }, []);


    return (
        <div className="space-y-8 animate-in fade-in duration-500">
            <div>
                <h1 className="text-3xl font-bold tracking-tight text-white flex items-center gap-3">
                    <BookOpen className="text-rose-600" /> Wiki Indesport
                </h1>
                <p className="text-zinc-500 mt-1">
                    Disciplinas que se imparten en el centro, con su ficha técnica y número de alumnos activos.
                </p>
            </div>

            {loading ? (
                <div className="flex flex-col items-center gap-3 py-20">
                    <Loader2 className="h-8 w-8 animate-spin text-rose-600" />
                    <span className="text-zinc-500 text-sm">Cargando wiki...</span>
                </div>
            ) : (
                <div className="grid gap-6 md:grid-cols-2">
                    {disciplinas.map(d => {
                        const ficha = getFicha(d.nombre);
                        const alumnos = alumnosPorDisciplina[d.nombre] || 0;
                        return (
                            <article
                                key={d.id}
                                className={`rounded-2xl border bg-black p-6 space-y-4 ${ficha ? "border-rose-600/30 md:col-span-2" : "border-zinc-900"}`}
                            >
                                <header className="flex items-start justify-between gap-4">
                                    <h2 className="text-xl font-black italic uppercase tracking-tight text-white">{d.nombre}</h2>
                                    <Badge className="bg-zinc-900 text-zinc-300 border-zinc-800 gap-1.5 shrink-0">
                                        <Users size={12} /> {alumnos} {alumnos === 1 ? "alumno" : "alumnos"}
                                    </Badge>
                                </header>

                                {ficha ? (
                                    <div className="space-y-4 text-sm text-zinc-400">
                                        <p className="text-zinc-300">{ficha.resumen}</p>
                                        <div className="grid gap-4 md:grid-cols-2">
                                            <section>
                                                <h3 className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-rose-500 mb-2"><Globe size={12} /> Origen</h3>
                                                <p>{ficha.origen}</p>
                                            </section>
                                            <section>
                                                <h3 className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-rose-500 mb-2"><Award size={12} /> Graduación</h3>
                                                <p>{ficha.graduacion}</p>
                                            </section>
                                            <section>
                                                <h3 className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-rose-500 mb-2"><Target size={12} /> Contenidos</h3>
                                                <ul className="list-disc pl-5 space-y-1">
                                                    {ficha.contenidos.map(c => <li key={c}>{c}</li>)}
                                                </ul>
                                            </section>
                                            <section>
                                                <h3 className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-rose-500 mb-2"><UserCheck size={12} /> Público</h3>
                                                <p>{ficha.publico}</p>
                                            </section>
                                        </div>
                                    </div>
                                ) : (
                                    <p className="text-sm text-zinc-600 italic">Ficha pendiente de redactar.</p>
                                )}
                            </article>
                        );
                    })}
                    {disciplinas.length === 0 && (
                        <p className="text-zinc-600 italic">No hay disciplinas configuradas.</p>
                    )}
                </div>
            )}
        </div>
    );
}
