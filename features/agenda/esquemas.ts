import { z } from "zod";
import { esFechaValida } from "@/lib/fechas";
import { clienteSchema } from "@/features/clientes/esquemas";
import { textoOpcional } from "@/lib/validacion";

export const ESTADOS = ["pendiente", "confirmada", "cancelada", "completada", "no_asistio"] as const;

export const cambiarEstadoSchema = z.object({
  citaId: z.uuid(),
  estado: z.enum(ESTADOS),
});

export const horariosPanelSchema = z.object({
  profesionalId: z.uuid(),
  servicioId: z.uuid(),
  fecha: z.string().refine(esFechaValida, "Fecha inválida."),
  /** Aplica la antelación mínima del negocio, como en la página pública (vista previa). */
  comoCliente: z.boolean().optional(),
});

/** Cita desde el panel. Precio y fin NO se aceptan: los calcula la base de datos. */
export const citaPanelSchema = z
  .object({
    clienteId: z
      .string()
      .transform((v) => v || null)
      .pipe(z.uuid().nullable()),
    nuevoCliente: clienteSchema.pick({ nombre: true, telefono: true }).nullable(),
    servicioId: z.uuid(),
    profesionalId: z.uuid(),
    inicio: z.iso.datetime({ offset: true }),
    notas: textoOpcional(1000),
  })
  .refine((d) => d.clienteId || d.nuevoCliente, {
    path: ["clienteId"],
    message: "Elige o registra un cliente.",
  });
