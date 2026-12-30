import { aInstante, diaSemana, esFechaValida, fechaEnZona, sumarDias } from "@/lib/fechas";

export type Vista = "dia" | "semana";

export interface RangoAgenda {
  vista: Vista;
  fecha: string;
  dias: string[];
  desde: Date;
  hasta: Date;
  anterior: string;
  siguiente: string;
}

/** Rango [desde, hasta) en UTC de la vista pedida, calculado en la zona del negocio. Semanas de lunes a domingo. */
export function rangoAgenda(
  vistaCruda: string | undefined,
  fechaCruda: string | undefined,
  zona: string,
  ahora = new Date(),
): RangoAgenda {
  const vista: Vista = vistaCruda === "semana" ? "semana" : "dia";
  const fecha = fechaCruda && esFechaValida(fechaCruda) ? fechaCruda : fechaEnZona(ahora, zona);

  if (vista === "dia") {
    return {
      vista,
      fecha,
      dias: [fecha],
      desde: aInstante(fecha, "00:00", zona),
      hasta: aInstante(sumarDias(fecha, 1), "00:00", zona),
      anterior: sumarDias(fecha, -1),
      siguiente: sumarDias(fecha, 1),
    };
  }
  const lunes = sumarDias(fecha, -((diaSemana(fecha) + 6) % 7));
  const dias = Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i));
  return {
    vista,
    fecha: lunes,
    dias,
    desde: aInstante(lunes, "00:00", zona),
    hasta: aInstante(sumarDias(lunes, 7), "00:00", zona),
    anterior: sumarDias(lunes, -7),
    siguiente: sumarDias(lunes, 7),
  };
}
