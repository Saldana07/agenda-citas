import { z } from "zod";
import { reservaSchema, tokenSchema } from "@/features/reservas/esquemas";
import { esFechaValida } from "@/lib/fechas";

export const FRANJAS = [
  { valor: "cualquiera", nombre: "Cualquier hora" },
  { valor: "manana", nombre: "Mañana" },
  { valor: "tarde", nombre: "Tarde" },
] as const;
export type Franja = (typeof FRANJAS)[number]["valor"];

const fechaSchema = z.string().refine(esFechaValida, "Fecha inválida.");

/** Unirse a la lista de espera: los mismos datos del cliente que una reserva, sin hora. */
export const unirseSchema = reservaSchema
  .pick({
    slug: true,
    servicioId: true,
    profesionalId: true,
    nombre: true,
    telefono: true,
    email: true,
    aceptaDatos: true,
    turnstileToken: true,
  })
  .extend({
    fecha: fechaSchema,
    franja: z.enum(["cualquiera", "manana", "tarde"]),
  });

export const diaConHorarioSchema = z.object({
  slug: z.string().min(3).max(60),
  servicioId: z.uuid(),
  profesionalId: z.uuid().nullable(),
  fecha: fechaSchema,
});

export const tomarTurnoSchema = z.object({
  token: tokenSchema,
  inicio: z.iso.datetime({ offset: true }),
});

export { tokenSchema };
