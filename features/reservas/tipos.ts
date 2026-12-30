import { z } from "zod";
import { Constants } from "@/lib/database.types";

const tipoSchema = z.enum(Constants.public.Enums.tipo_negocio);

export const negocioPublicoSchema = z.object({
  negocio: z.object({
    id: z.uuid(),
    nombre: z.string(),
    slug: z.string(),
    tipo: tipoSchema,
    zona_horaria: z.string(),
    telefono_whatsapp: z.string().nullable(),
    direccion: z.string().nullable(),
    logo_url: z.string().nullable(),
    politica_cancelacion_horas: z.number(),
  }),
  servicios: z.array(
    z.object({
      id: z.uuid(),
      nombre: z.string(),
      descripcion: z.string().nullable(),
      duracion_min: z.number(),
      precio_cop: z.number(),
    }),
  ),
  profesionales: z.array(
    z.object({
      id: z.uuid(),
      nombre: z.string(),
      foto_url: z.string().nullable(),
      bio: z.string().nullable(),
      servicio_ids: z.array(z.uuid()),
    }),
  ),
});
export type NegocioPublico = z.infer<typeof negocioPublicoSchema>;

export const citaPorTokenSchema = z.object({
  cita_id: z.uuid(),
  inicio: z.string(),
  fin: z.string(),
  estado: z.enum(["pendiente", "confirmada", "cancelada", "completada", "no_asistio"]),
  precio_cop: z.number(),
  servicio: z.object({ id: z.uuid(), nombre: z.string(), duracion_min: z.number() }),
  profesional: z.object({ id: z.uuid(), nombre: z.string() }),
  cliente_nombre: z.string().nullable(),
  negocio: z.object({
    nombre: z.string(),
    slug: z.string(),
    tipo: tipoSchema,
    zona_horaria: z.string(),
    telefono_whatsapp: z.string().nullable(),
    direccion: z.string().nullable(),
    politica_cancelacion_horas: z.number(),
  }),
  puede_modificar: z.boolean(),
});
export type CitaPorToken = z.infer<typeof citaPorTokenSchema>;

export interface HorarioLibre {
  /** ISO UTC */
  inicio: string;
  profesionalId: string;
}
