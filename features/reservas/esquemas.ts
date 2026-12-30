import { z } from "zod";
import { esFechaValida } from "@/lib/fechas";
import { normalizarTelefono } from "@/lib/telefono";

const fechaSchema = z.string().refine(esFechaValida, "Fecha inválida.");

export const consultaDisponibilidadSchema = z.object({
  slug: z.string().min(3).max(60),
  servicioId: z.uuid(),
  profesionalId: z.uuid().nullable(),
  fecha: fechaSchema,
});

/**
 * Datos que el cliente final puede enviar. Precio, duración y hora de fin NO
 * están aquí: se calculan en la base de datos a partir del servicio.
 * Las claves desconocidas se descartan (comportamiento por defecto de z.object).
 */
export const reservaSchema = z.object({
  slug: z.string().min(3).max(60),
  servicioId: z.uuid(),
  profesionalId: z.uuid().nullable(),
  inicio: z.iso.datetime({ offset: true }),
  nombre: z.string().trim().min(2, "Escribe tu nombre.").max(120),
  telefono: z
    .string()
    .trim()
    .max(30)
    .transform((v, ctx) => {
      const e164 = normalizarTelefono(v);
      if (!e164) {
        ctx.addIssue({ code: "custom", message: "Escribe un celular válido." });
        return z.NEVER;
      }
      return e164;
    }),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .refine((v) => v === "" || z.email().safeParse(v).success, "Escribe un correo válido.")
    .transform((v) => v || null),
  notas: z
    .string()
    .trim()
    .max(500, "Máximo 500 caracteres.")
    .transform((v) => v || null),
  aceptaDatos: z.literal(true, { error: "Debes autorizar el tratamiento de tus datos para reservar." }),
  turnstileToken: z.string().min(1, "Completa la verificación anti-bots.").max(2048),
});

export const tokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

export const reprogramarSchema = z.object({
  token: tokenSchema,
  nuevoInicio: z.iso.datetime({ offset: true }),
});

export const disponibilidadReprogramarSchema = z.object({
  token: tokenSchema,
  fecha: fechaSchema,
});
