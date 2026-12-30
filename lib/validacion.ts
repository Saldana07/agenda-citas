import { z } from "zod";

/** Texto opcional: "" -> null. */
export const textoOpcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres.`)
    .transform((v) => v || null);

export const enteroEnRango = (min: number, max: number, nombre: string) =>
  z.coerce
    .number({ error: `${nombre} debe ser un número.` })
    .int(`${nombre} debe ser un número entero.`)
    .min(min, `${nombre}: mínimo ${min}.`)
    .max(max, `${nombre}: máximo ${max}.`);

export const idSchema = z.uuid();
