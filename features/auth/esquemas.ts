import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email({ message: "Escribe un correo válido." }));

/** Igual a la política configurada en Supabase Auth (config.jsonc). */
export const contrasenaSchema = z
  .string()
  .min(10, "Mínimo 10 caracteres.")
  .max(72, "Máximo 72 caracteres.")
  .regex(/[a-z]/, "Incluye al menos una minúscula.")
  .regex(/[A-Z]/, "Incluye al menos una mayúscula.")
  .regex(/\d/, "Incluye al menos un número.");

export const loginContrasenaSchema = z.object({
  email: emailSchema,
  contrasena: z.string().min(1, "Escribe tu contraseña.").max(72),
  next: z.string().max(512).optional(),
});

export const magicLinkSchema = z.object({
  email: emailSchema,
  next: z.string().max(512).optional(),
});

export const registroSchema = z
  .object({
    email: emailSchema,
    contrasena: contrasenaSchema,
    confirmacion: z.string(),
    next: z.string().max(512).optional(),
  })
  .refine((d) => d.contrasena === d.confirmacion, {
    path: ["confirmacion"],
    message: "Las contraseñas no coinciden.",
  });

export const codigoMfaSchema = z.object({
  codigo: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "El código tiene 6 dígitos."),
});

export const verificarInscripcionMfaSchema = codigoMfaSchema.extend({
  factorId: z.uuid(),
});
