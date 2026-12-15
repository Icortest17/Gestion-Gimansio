"use client";

export const dynamic = "force-dynamic";

import { useState, useEffect } from "react";
import { Package, Plus, Trash, Loader2, ShoppingBag, Save, AlertCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/lib/supabase";
import { Database } from "@/types/database.types";
import { getMesActual, getStartAndEndOfMonth, generateListMonths } from "@/lib/utils-pagos";

type Producto = Database["public"]["Tables"]["productos_material"]["Row"];
type Venta = Database["public"]["Tables"]["ventas_material"]["Row"];

const hoy = () => new Date().toISOString().split("T")[0];
const euros = (n: number) => `${Number(n).toLocaleString("es-ES", { maximumFractionDigits: 2 })}€`;

export default function MaterialPage() {
    const [productos, setProductos] = useState<Producto[]>([]);
    const [ventas, setVentas] = useState<Venta[]>([]);
    const [nombresAlumnos, setNombresAlumnos] = useState<string[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Precios del catálogo en edición (id -> texto del input)
    const [preciosEdit, setPreciosEdit] = useState<Record<string, string>>({});
    const [nuevoProducto, setNuevoProducto] = useState("");
    const [nuevoPrecio, setNuevoPrecio] = useState("");

    // Formulario de venta
    const [productoId, setProductoId] = useState("");
    const [cantidad, setCantidad] = useState("1");
    const [precioVenta, setPrecioVenta] = useState("");
    const [comprador, setComprador] = useState("");
    const [fecha, setFecha] = useState(hoy());

    const [mesActualStr, setMesActualStr] = useState<string>(getMesActual());
    const mesesDisponibles = generateListMonths();

    useEffect(() => {
        loadData();
    }, [mesActualStr]);

    async function loadData() {
        setLoading(true);
        setError(null);
        const { start, end } = getStartAndEndOfMonth(mesActualStr);
        const [{ data: pData, error: pErr }, { data: vData, error: vErr }, { data: aData }] = await Promise.all([
            supabase.from("productos_material").select("*").eq("activo", true).order("nombre"),
            supabase.from("ventas_material").select("*").gte("fecha_venta", start).lte("fecha_venta", end)
                .order("fecha_venta", { ascending: false }).order("created_at", { ascending: false }),
            supabase.from("perfiles_alumnos").select("nombre_completo").order("nombre_completo"),
        ]);
        if (pErr || vErr) {
            setError("No se pudo cargar el material. ¿Se ha ejecutado el SQL de la migración 20261216_material.sql?");
        }
        if (pData) {
            setProductos(pData);
            setPreciosEdit(Object.fromEntries(pData.map(p => [p.id, String(p.precio)])));
        }
        if (vData) setVentas(vData);
        if (aData) setNombresAlumnos(Array.from(new Set(aData.map(a => a.nombre_completo))));
        setLoading(false);
    }

    function elegirProducto(id: string) {
        setProductoId(id);
        const p = productos.find(x => x.id === id);
        // Se propone el precio del catálogo, pero se puede cambiar en cada venta
        if (p) setPrecioVenta(String(p.precio));
    }

    async function guardarPrecio(p: Producto) {
        const valor = parseFloat(preciosEdit[p.id]);
        if (isNaN(valor) || valor < 0) return;
        const { error } = await supabase.from("productos_material").update({ precio: valor }).eq("id", p.id);
        if (error) return alert("Error al guardar el precio: " + error.message);
        setProductos(prev => prev.map(x => (x.id === p.id ? { ...x, precio: valor } : x)));
        if (productoId === p.id) setPrecioVenta(String(valor));
    }

    async function añadirProducto(e: React.FormEvent) {
        e.preventDefault();
        const nombre = nuevoProducto.trim();
        const precio = parseFloat(nuevoPrecio || "0");
        if (!nombre || isNaN(precio) || precio < 0) return;
        const { error } = await supabase.from("productos_material").insert([{ nombre, precio }]);
        if (error) {
            return alert(error.code === "23505" ? `"${nombre}" ya existe en el catálogo.` : "Error: " + error.message);
        }
        setNuevoProducto("");
        setNuevoPrecio("");
        loadData();
    }

    async function quitarProducto(p: Producto) {
        if (!confirm(`¿Quitar "${p.nombre}" del catálogo? Las ventas ya registradas se conservan.`)) return;
        // Se desactiva en lugar de borrar para no perder la referencia en ventas antiguas
        await supabase.from("productos_material").update({ activo: false }).eq("id", p.id);
        if (productoId === p.id) setProductoId("");
        loadData();
    }

    async function registrarVenta(e: React.FormEvent) {
        e.preventDefault();
        const p = productos.find(x => x.id === productoId);
        const cant = parseInt(cantidad);
        const precio = parseFloat(precioVenta);
        if (!p || isNaN(cant) || cant < 1 || isNaN(precio) || precio < 0) return;

        setIsSubmitting(true);
        const { error } = await supabase.from("ventas_material").insert([{
            producto_id: p.id,
            producto: p.nombre,
            cantidad: cant,
            precio_unitario: precio,
            comprador: comprador.trim() || null,
            fecha_venta: fecha,
        }]);
        setIsSubmitting(false);
        if (error) return alert("Error al registrar la venta: " + error.message);

        setCantidad("1");
        setComprador("");
        setPrecioVenta(String(p.precio));
        loadData();
    }

    async function borrarVenta(v: Venta) {
        if (!confirm(`¿Eliminar la venta de ${v.cantidad} × ${v.producto} (${euros(v.total)})?`)) return;
        await supabase.from("ventas_material").delete().eq("id", v.id);
        loadData();
    }

    const totalMes = ventas.reduce((acc, v) => acc + Number(v.total), 0);
    const totalVenta = (parseInt(cantidad) || 0) * (parseFloat(precioVenta) || 0);
    const resumenPorProducto = Object.values(
        ventas.reduce((acc: Record<string, { producto: string; unidades: number; total: number }>, v) => {
            acc[v.producto] ??= { producto: v.producto, unidades: 0, total: 0 };
            acc[v.producto].unidades += v.cantidad;
            acc[v.producto].total += Number(v.total);
            return acc;
        }, {})
    ).sort((a, b) => b.total - a.total);

    const inputCls = "bg-black border-zinc-800 text-white rounded-xl focus:border-rose-600 transition-colors";
    const labelCls = "text-[10px] font-bold text-zinc-500 uppercase tracking-widest ml-1";

    return (
        <div className="space-y-10 animate-in fade-in duration-500 pb-20">
            {/* Cabecera */}
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div className="space-y-2">
                    <h1 className="text-4xl font-black tracking-tighter text-white uppercase italic flex flex-wrap items-center gap-4">
                        Venta de <span className="text-rose-600">Material</span>
                        <Select value={mesActualStr} onValueChange={setMesActualStr}>
                            <SelectTrigger className="w-[200px] h-10 bg-zinc-900/50 border-zinc-800 text-rose-500 font-bold italic rounded-xl focus:ring-rose-500 transition-colors text-sm tracking-normal normal-case">
                                <SelectValue placeholder="Mes" />
                            </SelectTrigger>
                            <SelectContent className="bg-zinc-950 border-zinc-900 text-white">
                                {mesesDisponibles.map(mes => (
                                    <SelectItem key={mes} value={mes} className="focus:bg-zinc-900 focus:text-white cursor-pointer py-2 font-sans not-italic">
                                        {mes} {mes === getMesActual() && "(Mes Actual)"}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </h1>
                    <p className="text-zinc-500 text-sm font-medium">Guantes, vendas, bucales y demás material vendido. Suma a los ingresos del mes.</p>
                </div>

                <Card className="bg-zinc-950 border-zinc-900 px-8 py-5 rounded-3xl shadow-2xl relative overflow-hidden group min-w-[240px]">
                    <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:scale-110 transition-transform">
                        <ShoppingBag size={50} className="text-emerald-500" />
                    </div>
                    <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1 italic">Material vendido en {mesActualStr}</p>
                    <div data-testid="total-material" className="text-4xl font-black text-emerald-400 italic">{euros(totalMes)}</div>
                </Card>
            </div>

            {error && (
                <div className="flex items-center gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-300">
                    <AlertCircle size={18} /> {error}
                </div>
            )}

            <div className="grid gap-8 lg:grid-cols-12">
                <div className="lg:col-span-4 space-y-8">
                    {/* Registrar venta */}
                    <Card className="bg-zinc-950 border-zinc-900 rounded-3xl shadow-2xl">
                        <CardHeader>
                            <CardTitle className="text-white font-bold uppercase tracking-widest text-xs flex items-center gap-2">
                                <Plus size={14} className="text-emerald-500" /> Registrar Venta
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <form id="form-venta" onSubmit={registrarVenta} className="space-y-4">
                                <div className="space-y-2">
                                    <label htmlFor="venta-producto" className={labelCls}>Producto</label>
                                    <select
                                        id="venta-producto"
                                        value={productoId}
                                        onChange={(e) => elegirProducto(e.target.value)}
                                        className="h-10 w-full bg-black border border-zinc-800 rounded-xl px-3 text-sm text-white focus:outline-none focus:border-rose-600"
                                    >
                                        <option value="">Selecciona un producto...</option>
                                        {productos.map(p => (
                                            <option key={p.id} value={p.id}>{p.nombre} · {euros(p.precio)}</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <label htmlFor="venta-cantidad" className={labelCls}>Cantidad</label>
                                        <Input id="venta-cantidad" type="number" min="1" step="1" value={cantidad} onChange={(e) => setCantidad(e.target.value)} className={inputCls} />
                                    </div>
                                    <div className="space-y-2">
                                        <label htmlFor="venta-precio" className={labelCls}>Precio unidad (€)</label>
                                        <Input id="venta-precio" type="number" min="0" step="0.01" placeholder="0.00" value={precioVenta} onChange={(e) => setPrecioVenta(e.target.value)} className={inputCls} />
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <label htmlFor="venta-comprador" className={labelCls}>Comprador (opcional)</label>
                                    <Input id="venta-comprador" list="lista-alumnos" placeholder="Nombre del alumno" value={comprador} onChange={(e) => setComprador(e.target.value)} className={inputCls} />
                                    <datalist id="lista-alumnos">
                                        {nombresAlumnos.map(n => <option key={n} value={n} />)}
                                    </datalist>
                                </div>
                                <div className="space-y-2">
                                    <label htmlFor="venta-fecha" className={labelCls}>Fecha</label>
                                    <Input id="venta-fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className={`${inputCls} font-mono text-xs`} />
                                </div>
                                <div className="flex items-center justify-between rounded-2xl border border-zinc-900 bg-black px-4 py-3">
                                    <span className={labelCls}>Total</span>
                                    <span className="text-2xl font-black italic text-emerald-400">{euros(totalVenta)}</span>
                                </div>
                                <Button
                                    type="submit"
                                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white h-14 rounded-2xl font-black uppercase text-xs tracking-widest transition-all"
                                    disabled={isSubmitting || !productoId}
                                >
                                    {isSubmitting ? <Loader2 className="animate-spin h-5 w-5" /> : "Registrar Venta"}
                                </Button>
                            </form>
                        </CardContent>
                    </Card>

                    {/* Catálogo y precios */}
                    <Card className="bg-zinc-950 border-zinc-900 rounded-3xl shadow-2xl">
                        <CardHeader>
                            <CardTitle className="text-white font-bold uppercase tracking-widest text-xs flex items-center gap-2">
                                <Package size={14} className="text-rose-600" /> Catálogo y Precios
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            {productos.map(p => {
                                const cambiado = preciosEdit[p.id] !== undefined && parseFloat(preciosEdit[p.id]) !== Number(p.precio);
                                return (
                                    <div key={p.id} data-producto={p.nombre} className="flex items-center gap-2">
                                        <span className="flex-1 font-bold text-white uppercase italic text-sm">{p.nombre}</span>
                                        <Input
                                            type="number" min="0" step="0.01" aria-label={`Precio ${p.nombre}`}
                                            value={preciosEdit[p.id] ?? ""}
                                            onChange={(e) => setPreciosEdit(prev => ({ ...prev, [p.id]: e.target.value }))}
                                            onKeyDown={(e) => { if (e.key === "Enter") guardarPrecio(p); }}
                                            className={`${inputCls} w-24 text-right`}
                                        />
                                        <span className="text-zinc-500 text-sm">€</span>
                                        <Button type="button" size="icon" variant="ghost" aria-label={`Guardar precio ${p.nombre}`} onClick={() => guardarPrecio(p)}
                                            className={cambiado ? "text-emerald-400 hover:bg-emerald-500/10" : "text-zinc-700"}>
                                            <Save size={16} />
                                        </Button>
                                        <Button type="button" size="icon" variant="ghost" aria-label={`Quitar ${p.nombre}`} onClick={() => quitarProducto(p)}
                                            className="text-zinc-800 hover:text-rose-500 hover:bg-rose-500/10">
                                            <Trash size={16} />
                                        </Button>
                                    </div>
                                );
                            })}
                            <form onSubmit={añadirProducto} className="flex items-center gap-2 pt-4 border-t border-zinc-900">
                                <Input placeholder="Nuevo producto" value={nuevoProducto} onChange={(e) => setNuevoProducto(e.target.value)} className={`${inputCls} flex-1`} />
                                <Input type="number" min="0" step="0.01" placeholder="€" aria-label="Precio nuevo producto" value={nuevoPrecio} onChange={(e) => setNuevoPrecio(e.target.value)} className={`${inputCls} w-24 text-right`} />
                                <Button type="submit" size="icon" aria-label="Añadir producto" className="bg-rose-600 hover:bg-rose-700 text-white rounded-xl">
                                    <Plus size={16} />
                                </Button>
                            </form>
                        </CardContent>
                    </Card>
                </div>

                {/* Ventas del mes */}
                <div className="lg:col-span-8 space-y-6">
                    {resumenPorProducto.length > 0 && (
                        <div className="grid gap-4 sm:grid-cols-3">
                            {resumenPorProducto.map(r => (
                                <div key={r.producto} className="rounded-2xl border border-zinc-900 bg-zinc-950 p-4">
                                    <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">{r.producto}</p>
                                    <p className="text-2xl font-black italic text-white">{euros(r.total)}</p>
                                    <p className="text-[10px] font-bold uppercase text-zinc-600">{r.unidades} {r.unidades === 1 ? "unidad" : "unidades"}</p>
                                </div>
                            ))}
                        </div>
                    )}
                    <div className="rounded-3xl border border-zinc-900 bg-black overflow-hidden shadow-2xl">
                        <Table>
                            <TableHeader>
                                <TableRow className="border-zinc-900 hover:bg-transparent bg-zinc-950/80">
                                    <TableHead className="text-zinc-500 font-bold uppercase text-[9px] tracking-widest px-8 py-5 italic">Producto</TableHead>
                                    <TableHead className="text-zinc-500 font-bold uppercase text-[9px] tracking-widest text-center italic">Fecha</TableHead>
                                    <TableHead className="text-zinc-500 font-bold uppercase text-[9px] tracking-widest text-right italic">Unidades</TableHead>
                                    <TableHead className="text-zinc-500 font-bold uppercase text-[9px] tracking-widest text-right px-8 italic">Importe</TableHead>
                                    <TableHead className="w-[60px]"></TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {loading ? (
                                    <TableRow><TableCell colSpan={5} className="py-20 text-center animate-pulse text-zinc-600 font-black italic uppercase">Cargando datos...</TableCell></TableRow>
                                ) : ventas.length === 0 ? (
                                    <TableRow><TableCell colSpan={5} className="py-20 text-center text-zinc-600 italic text-xs">Sin ventas de material en {mesActualStr}.</TableCell></TableRow>
                                ) : (
                                    ventas.map(v => (
                                        <TableRow key={v.id} className="border-zinc-900 hover:bg-zinc-900/30 transition-all group">
                                            <TableCell className="px-8 py-5">
                                                <div className="font-bold text-white group-hover:text-emerald-400 transition-colors uppercase italic">{v.producto}</div>
                                                <div className="text-[9px] text-zinc-600 mt-1 uppercase font-bold tracking-widest">{v.comprador || "Sin comprador"}</div>
                                            </TableCell>
                                            <TableCell className="text-center text-zinc-500 text-xs font-mono">{v.fecha_venta}</TableCell>
                                            <TableCell className="text-right text-zinc-400 text-sm whitespace-nowrap">{v.cantidad} × {euros(v.precio_unitario)}</TableCell>
                                            <TableCell className="text-right px-8 font-black text-emerald-400 text-lg italic whitespace-nowrap">+{euros(v.total)}</TableCell>
                                            <TableCell>
                                                <Button variant="ghost" size="icon" aria-label="Eliminar venta" onClick={() => borrarVenta(v)} className="text-zinc-800 hover:text-rose-500 hover:bg-rose-500/10 rounded-xl">
                                                    <Trash size={16} />
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </div>
            </div>
        </div>
    );
}
