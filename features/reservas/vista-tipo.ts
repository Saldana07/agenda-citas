import type { TipoNegocio } from "@/lib/tipos-negocio";

/**
 * Lo que cambia en la vista del cliente según el tipo de negocio. Los colores y
 * la letra de los títulos viven en CSS (`.cliente[data-tipo=…]` en globals.css);
 * aquí solo van textos y pequeñas variaciones de forma.
 */
export interface VistaTipo {
  titulos: readonly [string, string, string, string];
  grupoServicios: string;
  notaProfesional: string;
  confirmacion: string;
  /** Forma del logo o de las iniciales en la portada. */
  formaLogo: string;
}

const BARBERIA: VistaTipo = {
  titulos: ["Elige tu servicio", "¿Con quién?", "¿Cuándo?", "Confirma tu cita"],
  grupoServicios: "Servicios",
  notaProfesional: 'Con "Cualquier profesional" te asignamos a quien esté libre a la hora que elijas.',
  confirmacion: "¡Cita confirmada!",
  formaLogo: "rounded-[22px]",
};

const SALON_BELLEZA: VistaTipo = {
  titulos: ["¿Qué te quieres hacer?", "¿Quién te atiende?", "¿Cuándo vienes?", "Confirma tu cita"],
  grupoServicios: "Nuestros servicios",
  notaProfesional: 'Con "Cualquier profesional" te atiende quien esté disponible a la hora que elijas.',
  confirmacion: "¡Tu cita está lista!",
  formaLogo: "rounded-full",
};

const VISTAS: Partial<Record<TipoNegocio, VistaTipo>> = {
  barberia: BARBERIA,
  salon_belleza: SALON_BELLEZA,
};

/** Vista del tipo; los tipos sin vista propia usan la de barbería. */
export function vistaDeTipo(tipo: TipoNegocio): VistaTipo {
  return VISTAS[tipo] ?? BARBERIA;
}
