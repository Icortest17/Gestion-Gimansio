import { supabase } from "@/lib/supabase";

export type FichaDisciplina = {
    nombre: string;
    resumen: string;
    origen: string;
    contenidos: string[];
    graduacion: string;
    publico: string;
};

/**
 * Catálogo de fichas de la Wiki de Indesport.
 * La clave es el nombre normalizado (minúsculas, sin acentos) de la disciplina
 * tal y como está guardada en la tabla `disciplinas`.
 */
export const CATALOGO_DISCIPLINAS: FichaDisciplina[] = [
    {
        nombre: "Taekwondo ITF",
        resumen:
            "Arte marcial coreano de la International Taekwon-Do Federation, centrado en técnica de piernas y puños, formas (Tul), combate y defensa personal.",
        origen:
            "Sistematizado por el General Choi Hong Hi; la ITF se fundó en 1966. Se diferencia del Taekwondo WT (olímpico) por su movimiento de onda (sine wave), sus 24 Tul y el combate semi-contacto con puños a la cara.",
        contenidos: [
            "Tul (formas): de Chon-Ji a Tong-Il, 24 en total",
            "Matsogi (combate): semi-contacto, libre y pactado",
            "Hosin Sul (defensa personal)",
            "Wirok (rotura de tablas) y técnicas especiales",
            "Teoría, terminología coreana y los 5 principios (cortesía, integridad, perseverancia, autocontrol y espíritu indomable)",
        ],
        graduacion:
            "10 Gup de color (blanco, amarillo, verde, azul, rojo y sus puntas) hasta 1.º Gup; después cinturón negro de 1.º a 9.º Dan.",
        publico: "Infantil, juvenil y adultos. Apto para iniciación y competición.",
    },
];

export const normalizarNombre = (s: string) =>
    s.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();

export const getFicha = (nombre: string) =>
    CATALOGO_DISCIPLINAS.find(f => normalizarNombre(f.nombre) === normalizarNombre(nombre));

const SEED_KEY = "indesport-seed-disciplinas-v1";

/**
 * Da de alta (una única vez por navegador) las disciplinas del catálogo que
 * todavía no existan en la tabla `disciplinas`. Si después se borra una a mano
 * desde Equipo, no se vuelve a crear.
 */
export async function asegurarDisciplinasCatalogo(existentes: { nombre: string }[]) {
    if (typeof window === "undefined") return false;
    if (window.localStorage.getItem(SEED_KEY)) return false;

    const nombres = new Set(existentes.map(d => normalizarNombre(d.nombre)));
    const faltantes = CATALOGO_DISCIPLINAS.filter(f => !nombres.has(normalizarNombre(f.nombre)));

    if (faltantes.length > 0) {
        const { error } = await supabase
            .from("disciplinas")
            .insert(faltantes.map(f => ({ nombre: f.nombre })));
        if (error) {
            console.error("No se pudieron crear las disciplinas del catálogo:", error.message);
            return false;
        }
    }
    window.localStorage.setItem(SEED_KEY, new Date().toISOString());
    return faltantes.length > 0;
}
