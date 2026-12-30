import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface CampoProps {
  id: string;
  etiqueta: string;
  error?: string;
  ayuda?: string;
  /** Marca visual de obligatorio; el input debe llevar también `required` o `aria-required`. */
  requerido?: boolean;
  children: ReactNode;
  className?: string;
}

/**
 * Campo accesible: label asociado, mensaje de ayuda y error anunciados
 * mediante aria-describedby (los inputs deben usar `describedBy(id, ...)`).
 */
export function Campo({ id, etiqueta, error, ayuda, requerido, children, className }: CampoProps) {
  return (
    <div className={cn("grid gap-1.5", className)}>
      <Label htmlFor={id}>
        {etiqueta}
        {requerido && (
          <span aria-hidden="true" className="text-destructive">
            *
          </span>
        )}
      </Label>
      {children}
      {ayuda && !error && (
        <p id={`${id}-ayuda`} className="text-sm text-muted-foreground">
          {ayuda}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function describedBy(id: string, error?: string, ayuda?: string): string | undefined {
  if (error) return `${id}-error`;
  if (ayuda) return `${id}-ayuda`;
  return undefined;
}
