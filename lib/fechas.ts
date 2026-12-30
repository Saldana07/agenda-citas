import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { es } from "date-fns/locale";

/** Zona por defecto del producto. Cada negocio puede tener la suya. */
export const ZONA_POR_DEFECTO = "America/Bogota";

const FECHA_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const HORA_RE = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;

/** ¿Es "YYYY-MM-DD" una fecha de calendario real? */
export function esFechaValida(fecha: string): boolean {
  const m = FECHA_RE.exec(fecha);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

/** Normaliza "HH:mm" o "HH:mm:ss" a "HH:mm:ss". Lanza si es inválida. */
export function normalizarHora(hora: string): string {
  const m = HORA_RE.exec(hora);
  if (!m) throw new Error(`Hora inválida: ${hora}`);
  return `${m[1]}:${m[2]}:${m[3] ?? "00"}`;
}

/** Día de la semana (0 = domingo ... 6 = sábado) de una fecha de calendario. */
export function diaSemana(fecha: string): number {
  const [y, m, d] = fecha.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** Convierte fecha + hora local de una zona a un instante UTC. */
export function aInstante(fecha: string, hora: string, zonaHoraria: string): Date {
  return fromZonedTime(`${fecha}T${normalizarHora(hora)}`, zonaHoraria);
}

/** Fecha de calendario ("YYYY-MM-DD") de un instante en una zona. */
export function fechaEnZona(instante: Date, zonaHoraria: string): string {
  return formatInTimeZone(instante, zonaHoraria, "yyyy-MM-dd");
}

/** Suma días a una fecha de calendario. */
export function sumarDias(fecha: string, dias: number): string {
  const [y, m, d] = fecha.split("-").map(Number) as [number, number, number];
  const dt = new Date(Date.UTC(y, m - 1, d + dias));
  return dt.toISOString().slice(0, 10);
}

/** "lunes 15 de enero" */
export function formatearFechaLarga(instante: Date | string, zonaHoraria: string): string {
  return formatInTimeZone(new Date(instante), zonaHoraria, "EEEE d 'de' MMMM", { locale: es });
}

/** "3:30 p. m." */
export function formatearHora(instante: Date | string, zonaHoraria: string): string {
  return formatInTimeZone(new Date(instante), zonaHoraria, "h:mm aaaa", { locale: es });
}

/** "lunes 15 de enero, 3:30 p. m." */
export function formatearFechaHora(instante: Date | string, zonaHoraria: string): string {
  return `${formatearFechaLarga(instante, zonaHoraria)}, ${formatearHora(instante, zonaHoraria)}`;
}

/** 30 → "30 min", 60 → "1 h", 90 → "1 h 30 min" */
export function formatearDuracion(minutos: number): string {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}
