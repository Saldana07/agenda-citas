import { z } from "zod";
import { normalizarTelefono } from "@/lib/telefono";
import { esSlugValido } from "@/lib/slug";
import { tipoNegocioSchema } from "@/lib/tipos-negocio";

export const telefonoOpcionalSchema = z
  .string()
  .trim()
  .max(30)
  .transform((v, ctx) => {
    if (!v) return null;
    const e164 = normalizarTelefono(v);
    if (!e164) {
      ctx.addIssue({ code: "custom", message: "Escribe un número de celular válido." });
      return z.NEVER;
    }
    return e164;
  });

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .refine(esSlugValido, "Usa de 3 a 60 letras minúsculas, números y guiones (no palabras reservadas).");

export const crearNegocioSchema = z.object({
  tipo: tipoNegocioSchema,
  nombre: z.string().trim().min(2, "Mínimo 2 caracteres.").max(120),
  slug: slugSchema,
  telefonoWhatsapp: telefonoOpcionalSchema,
});

export const ZONAS_HORARIAS = [
  "America/Bogota",
  "America/Lima",
  "America/Mexico_City",
  "America/Panama",
] as const;

export const editarNegocioSchema = z.object({
  nombre: z.string().trim().min(2).max(120),
  tipo: tipoNegocioSchema,
  telefonoWhatsapp: telefonoOpcionalSchema,
  direccion: z
    .string()
    .trim()
    .max(300)
    .transform((v) => v || null),
  zonaHoraria: z.enum(ZONAS_HORARIAS),
  politicaCancelacionHoras: z.coerce.number().int().min(0).max(720),
  antelacionMinimaMin: z.coerce.number().int().min(0).max(10080),
  activo: z.boolean(),
});
