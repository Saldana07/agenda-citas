import { flushSync } from "react-dom";

/**
 * Aplica un cambio de pantalla con View Transitions: la vista anterior se funde
 * con la nueva y los elementos compartidos (clases `vt-*`) viajan entre ambas.
 * Si el navegador no lo soporta, el cambio es inmediato.
 *
 * `despues` corre con el DOM ya actualizado: ahí va el foco, porque la
 * transición no lo mueve sola y el lector de pantalla perdería el lugar.
 */
export function conTransicion(cambio: () => void, despues?: () => void) {
  const aplicar = () => {
    flushSync(cambio);
    despues?.();
  };
  if (!document.startViewTransition) return aplicar();
  const t = document.startViewTransition(aplicar);
  // Se rechazan si otra transición la interrumpe; el cambio igual se aplicó.
  t.ready.catch(() => {});
  t.finished.catch(() => {});
}
