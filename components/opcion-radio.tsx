"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface OpcionRadioProps {
  name: string;
  value: string;
  checked: boolean;
  onChange: (value: string) => void;
  children: ReactNode;
  /** Nombre accesible si el texto visible es abreviado (p. ej. "vie 11 dic"). */
  etiqueta?: string;
  className?: string;
}

/**
 * Opción de selección única con un `<input type="radio">` nativo: el navegador
 * aporta la navegación con flechas, el foco y la semántica para lectores de
 * pantalla. El input se oculta visualmente (sin sacarlo del árbol de
 * accesibilidad) y la tarjeta se estila con `:has(:checked)` / `:has(:focus-visible)`.
 */
export function OpcionRadio({
  name,
  value,
  checked,
  onChange,
  children,
  etiqueta,
  className,
}: OpcionRadioProps) {
  return (
    <label
      className={cn(
        "group relative cursor-pointer touch-manipulation rounded-lg border transition-colors",
        "not-has-checked:hover:bg-muted",
        "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-foreground",
        className,
      )}
    >
      <input
        type="radio"
        className="sr-only"
        name={name}
        value={value}
        checked={checked}
        aria-label={etiqueta}
        onChange={() => onChange(value)}
      />
      {children}
    </label>
  );
}
