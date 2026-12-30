import type { ReactNode } from "react";

/**
 * Un template se vuelve a montar al cambiar de sección, así que el contenido
 * aparece con un fundido corto. No se repite con `router.refresh()`: la agenda
 * en vivo se actualiza sin parpadear.
 */
export default function PlantillaPanel({ children }: { children: ReactNode }) {
  return <div className="a-aparecer">{children}</div>;
}
