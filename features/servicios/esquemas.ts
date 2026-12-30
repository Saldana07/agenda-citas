import { z } from "zod";
import { enteroEnRango, textoOpcional } from "@/lib/validacion";

export const servicioSchema = z.object({
  nombre: z.string().trim().min(2, "Mínimo 2 caracteres.").max(120),
  descripcion: textoOpcional(1000),
  duracionMin: enteroEnRango(5, 720, "La duración"),
  precioCop: enteroEnRango(0, 10_000_000, "El precio"),
  bufferMin: enteroEnRango(0, 240, "El tiempo entre citas"),
  activo: z.boolean(),
});
