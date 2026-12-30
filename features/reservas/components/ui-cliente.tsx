import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Piezas visuales de la vista del cliente (estilo vidrio, ver `.cliente` en
 * globals.css). Solo presentación: sin estado ni datos.
 */

/** Grupo de filas con título opcional arriba y nota al pie, como una lista agrupada. */
export function Grupo({
  titulo,
  nota,
  children,
  className,
  idTitulo,
}: {
  titulo?: ReactNode;
  nota?: ReactNode;
  children: ReactNode;
  className?: string;
  idTitulo?: string;
}) {
  return (
    <section aria-labelledby={titulo ? idTitulo : undefined} className="grid gap-1.5">
      {titulo && (
        <h2
          id={idTitulo}
          className="px-4 text-[13px] font-normal tracking-normal text-[var(--c-txt2)] uppercase"
        >
          {titulo}
        </h2>
      )}
      <div className={cn("c-vidrio overflow-hidden", className)}>{children}</div>
      {nota && <div className="px-4 text-[13px] leading-snug text-[var(--c-txt2)]">{nota}</div>}
    </section>
  );
}

/** Fila "etiqueta · valor" de un grupo. */
export function FilaDato({
  etiqueta,
  children,
  fuerte,
}: {
  etiqueta: ReactNode;
  children: ReactNode;
  fuerte?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-baseline justify-between gap-3 px-4 py-3 text-[17px]",
        fuerte && "font-semibold",
      )}
    >
      <span>{etiqueta}</span>
      <span className={cn("text-right", !fuerte && "text-[var(--c-txt2)]")}>{children}</span>
    </div>
  );
}

/** Ícono cuadrado de color, como los de una lista de ajustes. */
export function IconoCuadro({ color, children }: { color: string; children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className="grid size-8 flex-none place-items-center rounded-lg text-white"
      style={{ background: color }}
    >
      {children}
    </span>
  );
}

export function Progreso({ paso, total }: { paso: number; total: number }) {
  return (
    <div
      role="progressbar"
      aria-label="Progreso de la reserva"
      aria-valuemin={1}
      aria-valuemax={total}
      aria-valuenow={paso}
      aria-valuetext={`Paso ${paso} de ${total}`}
      className="mx-1 h-1 overflow-hidden rounded-full bg-[var(--c-relleno)]"
    >
      <div
        className="h-full origin-left bg-[var(--c-ac)] transition-transform duration-300 ease-out"
        style={{ transform: `scaleX(${paso / total})` }}
      />
    </div>
  );
}

/** Barra superior translúcida con botón de volver, título y contador de pasos. */
export function BarraNavegacion({
  atras,
  onAtras,
  titulo,
  contador,
  logo,
}: {
  atras: string;
  onAtras: () => void;
  titulo: string;
  contador?: string;
  logo?: ReactNode;
}) {
  return (
    <div className="c-barra sticky top-0 z-20 border-b border-[var(--c-linea)]">
      <nav
        aria-label="Navegación de la reserva"
        className="mx-auto grid h-13 max-w-xl grid-cols-3 items-center px-2"
      >
        <button
          type="button"
          onClick={onAtras}
          className="inline-flex h-11 items-center gap-0.5 justify-self-start rounded-lg pr-2 text-[17px] text-[var(--c-ac-txt)]"
        >
          <ChevronLeft aria-hidden="true" className="size-6" strokeWidth={2.6} />
          {atras}
        </button>
        <span className="justify-self-center text-[17px] font-semibold whitespace-nowrap">{titulo}</span>
        <span className="flex items-center gap-2 justify-self-end pr-2 text-[15px] whitespace-nowrap text-[var(--c-txt2)]">
          {contador}
          {logo}
        </span>
      </nav>
    </div>
  );
}

/** Barra inferior fija de vidrio con el resumen y la acción principal. */
export function BarraInferior({ children }: { children: ReactNode }) {
  return (
    <div className="c-barra fixed inset-x-0 bottom-0 z-20 border-t border-[var(--c-linea)] pb-[max(env(safe-area-inset-bottom),16px)]">
      <div className="mx-auto flex max-w-xl items-center gap-3.5 px-4 pt-3">{children}</div>
    </div>
  );
}

/** Clases del botón principal en cápsula. */
export const botonCapsula =
  "inline-flex h-[50px] items-center justify-center gap-2 rounded-full bg-[var(--c-ac)] px-7 text-[17px] font-semibold text-white transition-[opacity,transform] duration-150 hover:opacity-90 active:scale-[0.97] disabled:opacity-50";
