import { z } from "zod";
import { Constants } from "@/lib/database.types";

export const entradaPorTokenSchema = z.object({
  entrada_id: z.uuid(),
  fecha: z.string(),
  franja: z.enum(["cualquiera", "manana", "tarde"]),
  estado: z.enum(["esperando", "por_avisar", "avisado", "reservado", "retirado"]),
  vencida: z.boolean(),
  cliente_nombre: z.string(),
  servicio: z.object({ id: z.uuid(), nombre: z.string(), duracion_min: z.number(), precio_cop: z.number() }),
  profesional: z.object({ id: z.uuid(), nombre: z.string() }).nullable(),
  negocio: z.object({
    nombre: z.string(),
    slug: z.string(),
    tipo: z.enum(Constants.public.Enums.tipo_negocio),
    zona_horaria: z.string(),
    telefono_whatsapp: z.string().nullable(),
    direccion: z.string().nullable(),
  }),
});
export type EntradaPorToken = z.infer<typeof entradaPorTokenSchema>;
