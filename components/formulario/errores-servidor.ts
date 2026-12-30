import type { FieldValues, Path, UseFormSetError } from "react-hook-form";

/** Copia los errores por campo devueltos por una Server Action al formulario. */
export function aplicarErroresServidor<T extends FieldValues>(
  campos: Record<string, string[]> | undefined,
  setError: UseFormSetError<T>,
) {
  for (const [campo, mensajes] of Object.entries(campos ?? {})) {
    if (mensajes[0]) setError(campo as Path<T>, { type: "server", message: mensajes[0] });
  }
}
