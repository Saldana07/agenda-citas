/**
 * Cálculo de horarios libres. Módulo PURO: no depende de la base de datos,
 * de la hora del sistema ni de la zona horaria de la máquina.
 *
 * Reglas (idénticas a private.calcular_disponibilidad en SQL):
 *  - Se generan candidatos cada `pasoMin` minutos desde el inicio de cada franja laboral.
 *  - El servicio [inicio, inicio + duración) debe caber completo dentro de la franja.
 *  - La ocupación [inicio, inicio + duración + buffer) no puede cruzarse con citas
 *    (su [inicio, ocupadoHasta)) ni con bloqueos. Los intervalos son semiabiertos:
 *    una cita que termina a las 10:00 y otra que empieza a las 10:00 NO se cruzan.
 *  - inicio >= ahora + antelación mínima.
 *
 * Aunque este cálculo diga que un horario está libre, la última palabra la tiene
 * el constraint de exclusión de la base de datos (carreras entre dos clientes).
 */
import { aInstante, diaSemana, esFechaValida } from "@/lib/fechas";

export interface FranjaLaboral {
  /** 0 = domingo ... 6 = sábado (hora local del negocio). */
  diaSemana: number;
  /** "HH:mm" o "HH:mm:ss" en hora local del negocio. */
  horaInicio: string;
  horaFin: string;
}

export interface Intervalo {
  inicio: Date;
  fin: Date;
}

export interface EntradaDisponibilidad {
  /** Fecha de calendario "YYYY-MM-DD" en la zona del negocio. */
  fecha: string;
  zonaHoraria: string;
  duracionMin: number;
  bufferMin: number;
  horarios: FranjaLaboral[];
  bloqueos: Intervalo[];
  /** Ocupación de citas no canceladas: [inicio, ocupado_hasta). */
  citas: Intervalo[];
  ahora: Date;
  antelacionMinimaMin: number;
  /** Cada cuánto se ofrecen horas (profesionales.intervalo_min). Por defecto 15 minutos. */
  pasoMin?: number;
}

export const PASO_POR_DEFECTO_MIN = 15;
const MINUTO_MS = 60_000;

/** Intervalos semiabiertos [a, b) y [c, d) se cruzan si a < d y c < b. */
export function seCruzan(a: Intervalo, b: Intervalo): boolean {
  return a.inicio.getTime() < b.fin.getTime() && b.inicio.getTime() < a.fin.getTime();
}

export function calcularHorariosLibres(entrada: EntradaDisponibilidad): Intervalo[] {
  const paso = entrada.pasoMin ?? PASO_POR_DEFECTO_MIN;
  if (!esFechaValida(entrada.fecha)) return [];
  if (!(entrada.duracionMin > 0) || !(paso > 0) || entrada.bufferMin < 0) return [];

  const dia = diaSemana(entrada.fecha);
  const duracionMs = entrada.duracionMin * MINUTO_MS;
  const ocupacionMs = (entrada.duracionMin + entrada.bufferMin) * MINUTO_MS;
  const minimo = entrada.ahora.getTime() + entrada.antelacionMinimaMin * MINUTO_MS;
  const ocupados = [...entrada.citas, ...entrada.bloqueos];

  const resultado = new Map<number, Intervalo>();

  for (const franja of entrada.horarios) {
    if (franja.diaSemana !== dia) continue;
    const inicioFranja = aInstante(entrada.fecha, franja.horaInicio, entrada.zonaHoraria).getTime();
    const finFranja = aInstante(entrada.fecha, franja.horaFin, entrada.zonaHoraria).getTime();
    if (finFranja <= inicioFranja) continue;

    for (let t = inicioFranja; t + duracionMs <= finFranja; t += paso * MINUTO_MS) {
      if (t < minimo) continue;
      const ocupacion: Intervalo = { inicio: new Date(t), fin: new Date(t + ocupacionMs) };
      if (ocupados.some((o) => seCruzan(ocupacion, o))) continue;
      resultado.set(t, { inicio: new Date(t), fin: new Date(t + duracionMs) });
    }
  }

  return [...resultado.values()].sort((a, b) => a.inicio.getTime() - b.inicio.getTime());
}

export interface HorarioConProfesional extends Intervalo {
  profesionalId: string;
}

/**
 * Para "cualquier profesional": une los horarios de varios profesionales y deja
 * un solo profesional por hora (el primero en el orden recibido).
 */
export function unirProfesionales(
  porProfesional: { profesionalId: string; horarios: Intervalo[] }[],
): HorarioConProfesional[] {
  const porHora = new Map<number, HorarioConProfesional>();
  for (const { profesionalId, horarios } of porProfesional) {
    for (const h of horarios) {
      const clave = h.inicio.getTime();
      if (!porHora.has(clave)) porHora.set(clave, { ...h, profesionalId });
    }
  }
  return [...porHora.values()].sort((a, b) => a.inicio.getTime() - b.inicio.getTime());
}
