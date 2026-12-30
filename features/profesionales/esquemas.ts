import { z } from "zod";
import { textoOpcional } from "@/lib/validacion";

const FECHA_HORA_LOCAL_RE = /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/;

export const profesionalSchema = z.object({
  nombre: z.string().trim().min(2, "Mínimo 2 caracteres.").max(120),
  bio: textoOpcional(1000),
  activo: z.boolean(),
  miembroId: z
    .string()
    .transform((v) => v || null)
    .pipe(z.uuid().nullable()),
});

export const serviciosAsignadosSchema = z.object({
  servicioIds: z.array(z.uuid()).max(200),
});

/** Fechas en hora local del negocio ("YYYY-MM-DDTHH:mm", como input datetime-local). */
export const bloqueoSchema = z
  .object({
    inicio: z.string().regex(FECHA_HORA_LOCAL_RE, "Fecha inválida."),
    fin: z.string().regex(FECHA_HORA_LOCAL_RE, "Fecha inválida."),
    motivo: textoOpcional(200),
  })
  .refine((d) => d.fin > d.inicio, { path: ["fin"], message: "Debe ser posterior al inicio." });
