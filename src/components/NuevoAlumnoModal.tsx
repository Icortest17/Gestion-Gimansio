"use client";

import { useState, useEffect, useMemo } from "react";
import { PlusCircle, Loader2, History, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/lib/supabase";
import { formatDateToMes } from "@/lib/utils-pagos";

/** Ficha previa de un alumno, combinando la Agenda con su último perfil registrado. */
type Sugerencia = {
    nombre: string;
    telefono: string | null;
    disciplina: string | null;
    entrenador_id: string | null;
    entrenador_nombre: string | null;
    precio_mensual: number | null;
    ultimoPago: string | null;
    activo: boolean;
};

const normalizar = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();

export function NuevoAlumnoModal({ onAlumnoCreated }: { onAlumnoCreated: () => void }) {
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [disciplinas, setDisciplinas] = useState<{ id: string, nombre: string }[]>([]);
    const [entrenadores, setEntrenadores] = useState<{ id: string, nombre: string }[]>([]);
    const [fichas, setFichas] = useState<Sugerencia[]>([]);
    const [mostrarSugerencias, setMostrarSugerencias] = useState(false);
    const [autocompletado, setAutocompletado] = useState<Sugerencia | null>(null);

    const [formData, setFormData] = useState({
        nombre_completo: "",
        telefono: "",
        disciplina: "",
        entrenador_id: "",
        entrenador_nombre: "",
        precio_mensual: "",
        fecha_ingreso: new Date().toISOString().split('T')[0],
        registrarPago: true,
        es_recurrente: true
    });

    useEffect(() => {
        if (open) {
            loadOptions();
        }
    }, [open]);

    async function loadOptions() {
        const [{ data: dData }, { data: eData }, { data: cData }, { data: aData }] = await Promise.all([
            supabase.from("disciplinas").select("*").order("nombre"),
            supabase.from("entrenadores").select("id, nombre").order("nombre"),
            supabase.from("contactos").select("nombre_completo, telefono, fecha_ultimo_pago"),
            supabase
                .from("perfiles_alumnos")
                .select("nombre_completo, telefono, disciplina, entrenador_id, entrenador_asignado, precio_mensual, fecha_ingreso, fecha_baja")
                .order("fecha_ingreso", { ascending: false }),
        ]);

        if (dData) setDisciplinas(dData);
        if (eData) setEntrenadores(eData);

        // Fichas para autocompletar: Agenda + último perfil de cada nombre
        const hoy = new Date().toISOString().split("T")[0];
        const mapa = new Map<string, Sugerencia>();
        for (const a of aData || []) {
            const k = normalizar(a.nombre_completo);
            const activo = !a.fecha_baja || a.fecha_baja > hoy;
            const previa = mapa.get(k);
            if (!previa) {
                mapa.set(k, {
                    nombre: a.nombre_completo, telefono: a.telefono, disciplina: a.disciplina,
                    entrenador_id: a.entrenador_id, entrenador_nombre: a.entrenador_asignado,
                    precio_mensual: a.precio_mensual, ultimoPago: null, activo,
                });
            } else if (activo) {
                previa.activo = true; // basta con un perfil vigente para avisar
            }
        }
        for (const c of cData || []) {
            const k = normalizar(c.nombre_completo);
            const previa = mapa.get(k);
            if (previa) {
                previa.ultimoPago = c.fecha_ultimo_pago;
                previa.telefono = previa.telefono || c.telefono;
            } else {
                mapa.set(k, {
                    nombre: c.nombre_completo, telefono: c.telefono, disciplina: null, entrenador_id: null,
                    entrenador_nombre: null, precio_mensual: null, ultimoPago: c.fecha_ultimo_pago, activo: false,
                });
            }
        }
        setFichas(Array.from(mapa.values()));

        // Pre-select first options if available
        setFormData(prev => ({
            ...prev,
            disciplina: dData?.[0]?.nombre || "",
            entrenador_id: eData?.[0]?.id || "",
            entrenador_nombre: eData?.[0]?.nombre || "",
        }));
    }

    const sugerencias = useMemo(() => {
        const q = normalizar(formData.nombre_completo);
        if (q.length < 2) return [];
        return fichas.filter(f => normalizar(f.nombre).includes(q)).slice(0, 6);
    }, [formData.nombre_completo, fichas]);

    const aplicarFicha = (f: Sugerencia) => {
        const entrenadorExiste = f.entrenador_id && entrenadores.some(e => e.id === f.entrenador_id);
        const disciplinaExiste = f.disciplina && disciplinas.some(d => d.nombre === f.disciplina);
        setFormData(prev => ({
            ...prev,
            nombre_completo: f.nombre,
            telefono: f.telefono || prev.telefono,
            disciplina: disciplinaExiste ? f.disciplina! : prev.disciplina,
            entrenador_id: entrenadorExiste ? f.entrenador_id! : prev.entrenador_id,
            entrenador_nombre: entrenadorExiste ? (f.entrenador_nombre || prev.entrenador_nombre) : prev.entrenador_nombre,
            precio_mensual: f.precio_mensual != null ? String(f.precio_mensual) : prev.precio_mensual,
        }));
        setAutocompletado(f);
        setMostrarSugerencias(false);
    };

    const formatFecha = (d: string | null) => d ? new Date(d).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" }) : null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        try {
            // 1. Insertar Alumno
            const { data: alumno, error: alumnoError } = await supabase.from("perfiles_alumnos").insert([
                {
                    nombre_completo: formData.nombre_completo,
                    telefono: formData.telefono || null,
                    disciplina: formData.disciplina,
                    entrenador_asignado: formData.entrenador_nombre,
                    entrenador_id: formData.entrenador_id,
                    precio_mensual: parseFloat(formData.precio_mensual),
                    fecha_ingreso: formData.fecha_ingreso,
                    es_recurrente: formData.es_recurrente
                },
            ]).select().single();

            if (alumnoError) throw alumnoError;

            // 2. Registrar Pago Automático si está marcado
            if (formData.registrarPago && alumno) {
                const mesPago = formatDateToMes(formData.fecha_ingreso);
                const { error: pagoError } = await supabase.from("registro_pagos").insert([
                    {
                        alumno_id: alumno.id,
                        mes_correspondiente: mesPago,
                        monto: alumno.precio_mensual,
                        fecha_pago: new Date().toISOString().split('T')[0]
                    }
                ]);
                if (pagoError) console.error("Error al registrar pago automático:", pagoError.message);
            }

            setOpen(false);
            setAutocompletado(null);
            setFormData({
                nombre_completo: "",
                telefono: "",
                disciplina: "",
                entrenador_id: "",
                entrenador_nombre: "",
                precio_mensual: "",
                fecha_ingreso: new Date().toISOString().split('T')[0],
                registrarPago: true,
                es_recurrente: true
            });
            onAlumnoCreated();
        } catch (err: any) {
            alert("Error creando alumno: " + err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button className="w-full sm:w-auto bg-primary hover:bg-primary/90 text-white">
                    <PlusCircle className="mr-2 h-4 w-4" /> Nuevo Alumno
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px] bg-card border-border">
                <DialogHeader>
                    <DialogTitle className="text-foreground">Registrar Nuevo Alumno</DialogTitle>
                    <DialogDescription className="text-muted-foreground">
                        Añade los datos del nuevo estudiante a tu academia.
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4 py-4">
                    <div className="space-y-2 relative">
                        <Label htmlFor="nombre" className="text-foreground">Nombre Completo</Label>
                        <Input
                            id="nombre"
                            required
                            autoComplete="off"
                            className="bg-background border-border"
                            value={formData.nombre_completo}
                            onChange={(e) => {
                                setFormData({ ...formData, nombre_completo: e.target.value });
                                setAutocompletado(null);
                                setMostrarSugerencias(true);
                            }}
                            onFocus={() => setMostrarSugerencias(true)}
                            onBlur={() => setTimeout(() => setMostrarSugerencias(false), 150)}
                            placeholder="Escribe para buscar en la Agenda..."
                        />
                        {mostrarSugerencias && sugerencias.length > 0 && (
                            <ul role="listbox" className="absolute z-50 mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-950 shadow-2xl overflow-hidden">
                                {sugerencias.map(f => (
                                    <li key={f.nombre}>
                                        <button
                                            type="button"
                                            role="option"
                                            aria-selected={false}
                                            onMouseDown={(e) => e.preventDefault()}
                                            onClick={() => aplicarFicha(f)}
                                            className="w-full text-left px-3 py-2 hover:bg-zinc-900 flex items-center justify-between gap-3"
                                        >
                                            <span>
                                                <span className="block text-sm text-white font-medium">{f.nombre}</span>
                                                <span className="block text-[11px] text-zinc-500">
                                                    {[f.disciplina, f.entrenador_nombre, f.precio_mensual != null ? `${f.precio_mensual}€` : null].filter(Boolean).join(" · ") || f.telefono || "Solo en Agenda"}
                                                </span>
                                            </span>
                                            <span className={`text-[10px] shrink-0 ${f.activo ? "text-amber-400" : "text-zinc-500"}`}>
                                                {f.activo ? "Ya activo" : f.ultimoPago ? `Último pago ${formatFecha(f.ultimoPago)}` : ""}
                                            </span>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                        {autocompletado && (
                            <p className={`flex items-start gap-2 text-xs rounded-lg px-3 py-2 ${autocompletado.activo ? "text-amber-400 bg-amber-500/10" : "text-emerald-400 bg-emerald-500/10"}`}>
                                {autocompletado.activo ? <AlertTriangle size={14} className="shrink-0 mt-0.5" /> : <History size={14} className="shrink-0 mt-0.5" />}
                                {autocompletado.activo
                                    ? "Este alumno ya está activo. Si lo das de alta otra vez aparecerá duplicado en el Dashboard."
                                    : "Datos recuperados de su ficha anterior. Revísalos antes de guardar."}
                            </p>
                        )}
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="telefono" className="text-foreground">Teléfono (Opcional)</Label>
                        <Input
                            id="telefono"
                            className="bg-background border-border"
                            value={formData.telefono}
                            onChange={(e) => setFormData({ ...formData, telefono: e.target.value })}
                            placeholder="+34 600..."
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="disciplina" className="text-foreground">Disciplina</Label>
                            <Select
                                value={formData.disciplina}
                                onValueChange={(value) => setFormData({ ...formData, disciplina: value })}
                            >
                                <SelectTrigger id="disciplina" className="bg-background border-border">
                                    <SelectValue placeholder="Seleccionar" />
                                </SelectTrigger>
                                <SelectContent className="bg-popover border-border">
                                    {disciplinas.map(d => (
                                        <SelectItem key={d.id} value={d.nombre}>{d.nombre}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="entrenador" className="text-foreground">Entrenador</Label>
                            <Select
                                value={formData.entrenador_id}
                                onValueChange={(value) => {
                                    const coach = entrenadores.find(c => c.id === value);
                                    setFormData({
                                        ...formData,
                                        entrenador_id: value,
                                        entrenador_nombre: coach?.nombre || ""
                                    });
                                }}
                            >
                                <SelectTrigger id="entrenador" className="bg-background border-border">
                                    <SelectValue placeholder="Seleccionar" />
                                </SelectTrigger>
                                <SelectContent className="bg-popover border-border">
                                    {entrenadores.map(e => (
                                        <SelectItem key={e.id} value={e.id}>{e.nombre}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="precio" className="text-foreground">Cuota Mensual (€/$)</Label>
                            <Input
                                id="precio"
                                type="number"
                                step="0.01"
                                min="0"
                                required
                                className="bg-background border-border"
                                value={formData.precio_mensual}
                                onChange={(e) => setFormData({ ...formData, precio_mensual: e.target.value })}
                                placeholder="Ej: 50.00"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="fecha_ingreso" className="text-foreground">Fecha Ingreso</Label>
                            <Input
                                id="fecha_ingreso"
                                type="date"
                                required
                                className="bg-background border-border"
                                value={formData.fecha_ingreso}
                                onChange={(e) => setFormData({ ...formData, fecha_ingreso: e.target.value })}
                            />
                        </div>
                    </div>

                    <div className="flex items-center space-x-2 py-2">
                        <input
                            type="checkbox"
                            id="registrarPago"
                            checked={formData.registrarPago}
                            onChange={(e) => setFormData({ ...formData, registrarPago: e.target.checked })}
                            className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                        />
                        <Label htmlFor="registrarPago" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer">
                            Registrar cobro del primer mes automáticamente
                        </Label>
                    </div>

                    <div className="flex items-center space-x-2 py-2">
                        <input
                            type="checkbox"
                            id="es_recurrente"
                            checked={formData.es_recurrente}
                            onChange={(e) => setFormData({ ...formData, es_recurrente: e.target.checked })}
                            className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                        />
                        <Label htmlFor="es_recurrente" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer">
                            Alumno Recurrente (Aparecerá el próximo mes)
                        </Label>
                    </div>
                    <DialogFooter>
                        <Button type="submit" disabled={loading} className="w-full bg-primary hover:bg-primary/90 text-white">
                            {loading ? <Loader2 className="animate-spin h-4 w-4" /> : "Guardar Alumno"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
