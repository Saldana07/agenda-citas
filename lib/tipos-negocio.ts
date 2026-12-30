import { z } from "zod";
import type { Enums } from "@/lib/database.types";

export type TipoNegocio = Enums<"tipo_negocio">;

/**
 * Catálogo de tipos de negocio. Solo los `disponible` tienen vista propia para
 * el cliente; los demás se muestran deshabilitados ("Próximamente"). La base de
 * datos aplica la misma regla con la restricción `negocios_tipo_disponible`.
 */
export const TIPOS_NEGOCIO: readonly {
  valor: TipoNegocio;
  nombre: string;
  descripcion: string;
  disponible: boolean;
}[] = [
  { valor: "barberia", nombre: "Barbería", descripcion: "Cortes, barba y afeitado.", disponible: true },
  {
    valor: "salon_belleza",
    nombre: "Salón de belleza",
    descripcion: "Cabello, color, uñas y peinados.",
    disponible: true,
  },
  { valor: "spa", nombre: "Spa", descripcion: "Masajes y relajación.", disponible: false },
  { valor: "unas", nombre: "Uñas", descripcion: "Manicure, pedicure y diseño.", disponible: false },
  {
    valor: "estetica",
    nombre: "Centro de estética",
    descripcion: "Faciales y tratamientos.",
    disponible: false,
  },
];

export const TIPOS_DISPONIBLES = ["barberia", "salon_belleza"] as const satisfies readonly TipoNegocio[];

export const tipoNegocioSchema = z.enum(TIPOS_DISPONIBLES, { error: "Elige el tipo de negocio." });

export function nombreTipo(tipo: TipoNegocio): string {
  return TIPOS_NEGOCIO.find((t) => t.valor === tipo)?.nombre ?? tipo;
}
