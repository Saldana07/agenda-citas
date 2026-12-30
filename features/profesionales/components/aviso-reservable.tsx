import type { ReactNode } from "react";
import { TriangleAlert } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

/**
 * Explica por qué un profesional no aparece en la página de reservas: el cliente
 * elige primero un servicio y solo ve a quienes lo prestan y tienen horario.
 */
export function AvisoReservable({
  nombre,
  sinServicios,
  sinHorario,
  accion,
}: {
  nombre: string;
  sinServicios: boolean;
  sinHorario: boolean;
  accion?: ReactNode;
}) {
  if (!sinServicios && !sinHorario) return null;
  const falta =
    sinServicios && sinHorario
      ? "servicios asignados ni horario"
      : sinServicios
        ? "servicios asignados"
        : "horario semanal";
  return (
    <Alert
      role="status"
      className="border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
    >
      <TriangleAlert aria-hidden="true" />
      <AlertTitle>{nombre} todavía no aparece en tu página de reservas</AlertTitle>
      <AlertDescription className="text-current">
        <p>
          No tiene {falta}. Tus clientes eligen primero un servicio y solo ven a los profesionales que lo
          prestan y tienen horario.
        </p>
        {accion}
      </AlertDescription>
    </Alert>
  );
}
