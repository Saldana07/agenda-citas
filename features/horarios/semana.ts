import { z } from "zod";
import { idSchema } from "@/lib/validacion";

const HORA_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Orden de la semana en pantalla (lunes primero); `dia` usa 0 = domingo como la base de datos. */
export const DIAS_SEMANA = [
  { dia: 1, nombre: "Lunes", corto: "Lun" },
  { dia: 2, nombre: "Martes", corto: "Mar" },
  { dia: 3, nombre: "Miércoles", corto: "Mié" },
  { dia: 4, nombre: "Jueves", corto: "Jue" },
  { dia: 5, nombre: "Viernes", corto: "Vie" },
  { dia: 6, nombre: "Sábado", corto: "Sáb" },
  { dia: 0, nombre: "Domingo", corto: "Dom" },
] as const;

export interface Franja {
  dia: number;
  inicio: string; // "HH:mm" hora local del negocio
  fin: string;
}

const franjaSchema = z
  .object({
    dia: z.number().int().min(0).max(6),
    inicio: z.string().regex(HORA_RE, "Hora inválida."),
    fin: z.string().regex(HORA_RE, "Hora inválida."),
  })
  .refine((f) => f.fin > f.inicio, "La hora de cierre debe ser posterior a la de apertura.");

/** Índices de las franjas que se cruzan con otra del mismo día (intervalos [inicio, fin)). */
export function franjasCruzadas(franjas: readonly Franja[]): Set<number> {
  const cruzadas = new Set<number>();
  franjas.forEach((a, i) => {
    franjas.forEach((b, j) => {
      if (i < j && a.dia === b.dia && a.inicio < b.fin && b.inicio < a.fin) {
        cruzadas.add(i);
        cruzadas.add(j);
      }
    });
  });
  return cruzadas;
}

export const semanaSchema = z.object({
  profesionalId: idSchema,
  franjas: z
    .array(franjaSchema)
    .max(200, "Demasiadas franjas.")
    .refine((f) => franjasCruzadas(f).size === 0, "Hay franjas que se cruzan el mismo día."),
  /** Cada cuántos minutos se ofrecen las horas al cliente. */
  intervaloMin: z.number().int().min(5).max(240),
});

/** Minutos totales de trabajo en la semana. */
export function minutosSemana(franjas: readonly Franja[]): number {
  return franjas.reduce((t, f) => t + Math.max(0, aMinutos(f.fin) - aMinutos(f.inicio)), 0);
}

export const aMinutos = (hora: string) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));
export const aHora = (min: number) =>
  `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

/* -----------------------------------------------------------------------------
 * Elegir horas en vez de escribir rangos. El horario se sigue guardando como
 * franjas: marcar 9:00, 9:30 y 10:00 (cada 30 min) es la franja 9:00–10:30.
 * -------------------------------------------------------------------------- */

/** Divisores de la hora: así las horas en punto siempre están en la cuadrícula. */
export const INTERVALOS = [15, 20, 30, 60] as const;

/** Intervalo que corresponde a lo que dura un servicio (50 min → cada hora). */
export function intervaloParaDuracion(duracionMin: number): number {
  return INTERVALOS.find((i) => i >= duracionMin) ?? 60;
}

/** Sugerencia inicial: la duración del medio entre los servicios del profesional. */
export function intervaloSugerido(duraciones: readonly number[]): number {
  if (duraciones.length === 0) return 30;
  const orden = [...duraciones].sort((a, b) => a - b);
  return intervaloParaDuracion(orden[Math.floor((orden.length - 1) / 2)]!);
}

/** Horas de la cuadrícula de un día (6:00 a 22:00, o más si el horario ya se sale de ahí). */
export function horasCuadricula(franjasDia: readonly Franja[], intervalo: number): string[] {
  const desde = Math.min(6 * 60, ...franjasDia.map((f) => Math.floor(aMinutos(f.inicio) / 60) * 60));
  const hasta = Math.min(
    23 * 60,
    Math.max(22 * 60, ...franjasDia.map((f) => Math.ceil(aMinutos(f.fin) / 60) * 60)),
  );
  const horas: string[] = [];
  for (let m = desde; m + intervalo <= hasta; m += intervalo) horas.push(aHora(m));
  return horas;
}

/** ¿La hora está completa dentro del horario del día? */
export function horaMarcada(franjasDia: readonly Franja[], hora: string, intervalo: number): boolean {
  const fin = aHora(aMinutos(hora) + intervalo);
  return unir(franjasDia).some((f) => f.inicio <= hora && f.fin >= fin);
}

/** Une franjas pegadas o cruzadas del mismo día y las ordena. */
export function unir(franjasDia: readonly Franja[]): Franja[] {
  const salida: Franja[] = [];
  for (const f of [...franjasDia].sort((a, b) => a.inicio.localeCompare(b.inicio))) {
    const ultima = salida.at(-1);
    if (ultima && f.inicio <= ultima.fin) ultima.fin = f.fin > ultima.fin ? f.fin : ultima.fin;
    else salida.push({ dia: f.dia, inicio: f.inicio, fin: f.fin });
  }
  return salida;
}

/** Marca o desmarca horas de un día y devuelve sus franjas. */
export function marcarHoras(
  franjasDia: readonly Franja[],
  dia: number,
  horas: readonly string[],
  intervalo: number,
  marcar: boolean,
): Franja[] {
  let actuales = unir(franjasDia);
  for (const inicio of horas) {
    const fin = aHora(aMinutos(inicio) + intervalo);
    actuales = marcar
      ? unir([...actuales, { dia, inicio, fin }])
      : actuales.flatMap((f) => [
          ...(f.inicio < inicio ? [{ ...f, fin: f.fin < inicio ? f.fin : inicio }] : []),
          ...(f.fin > fin ? [{ ...f, inicio: f.inicio > fin ? f.inicio : fin }] : []),
        ]);
  }
  return actuales;
}

/** ¿Todas las franjas empiezan y terminan en horas de la cuadrícula? */
export function encajaEnCuadricula(franjasDia: readonly Franja[], intervalo: number): boolean {
  return franjasDia.every((f) => aMinutos(f.inicio) % intervalo === 0 && aMinutos(f.fin) % intervalo === 0);
}

/** Al cambiar el intervalo, deja solo las horas completas de la nueva cuadrícula. */
export function ajustarACuadricula(franjas: readonly Franja[], intervalo: number): Franja[] {
  return DIAS_SEMANA.flatMap(({ dia }) => {
    const delDia = franjas.filter((f) => f.dia === dia);
    const horas = horasCuadricula(delDia, intervalo).filter((h) => horaMarcada(delDia, h, intervalo));
    return marcarHoras([], dia, horas, intervalo, true);
  });
}
