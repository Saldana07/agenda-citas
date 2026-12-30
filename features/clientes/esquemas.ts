import { z } from "zod";
import { normalizarTelefono } from "@/lib/telefono";
import { textoOpcional } from "@/lib/validacion";

export const telefonoSchema = z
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
  });

export const emailOpcionalSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .refine((v) => v === "" || z.email().safeParse(v).success, "Correo inválido.")
  .transform((v) => v || null);

export const clienteSchema = z.object({
  nombre: z.string().trim().min(2, "Mínimo 2 caracteres.").max(120),
  telefono: telefonoSchema,
  email: emailOpcionalSchema,
  notas: textoOpcional(2000),
  alergias: textoOpcional(1000),
});

/** Limpia el texto de búsqueda para usarlo en filtros de PostgREST. */
export function limpiarBusqueda(q: string): string {
  return q
    .normalize("NFC")
    .replace(/[^\p{L}\p{N} +@.-]/gu, "")
    .trim()
    .slice(0, 60);
}
