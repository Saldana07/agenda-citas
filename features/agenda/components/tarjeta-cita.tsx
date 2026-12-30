"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatearHora } from "@/lib/fechas";
import { formatearCOP } from "@/lib/dinero";
import { cn } from "@/lib/utils";
import { cambiarEstadoCita, enlaceWhatsAppCita } from "../acciones";
import type { ESTADOS } from "../esquemas";

type Estado = (typeof ESTADOS)[number];

export interface CitaAgenda {
  id: string;
  inicio: string;
  fin: string;
  estado: Estado;
  precio_cop: number;
  notas: string | null;
  origen: "publico" | "panel";
  profesional_id: string;
  clienteNombre: string | null;
  servicioNombre: string;
}

const ESTILO: Record<Estado, string> = {
  pendiente: "border-l-amber-500",
  confirmada: "border-l-sky-600",
  completada: "border-l-emerald-600",
  cancelada: "border-l-slate-300 opacity-60",
  no_asistio: "border-l-rose-600",
};
const NOMBRE: Record<Estado, string> = {
  pendiente: "Pendiente",
  confirmada: "Confirmada",
  completada: "Completada",
  cancelada: "Cancelada",
  no_asistio: "No asistió",
};

export function TarjetaCita({
  cita,
  zonaHoraria,
  editable,
}: {
  cita: CitaAgenda;
  zonaHoraria: string;
  editable: boolean;
}) {
  const [pendiente, iniciar] = useTransition();

  const cambiar = (estado: Estado) =>
    iniciar(async () => {
      const r = await cambiarEstadoCita({ citaId: cita.id, estado });
      if (r.ok) toast.success(`Cita marcada como ${NOMBRE[estado].toLowerCase()}.`);
      else toast.error(r.error);
    });

  const whatsapp = () =>
    iniciar(async () => {
      // Se abre la ventana antes del await para que el navegador no la bloquee.
      const ventana = window.open("about:blank", "_blank");
      const r = await enlaceWhatsAppCita(cita.id);
      if (r.ok && ventana) {
        ventana.opener = null;
        ventana.location.href = r.datos.url;
      } else {
        ventana?.close();
        if (!r.ok) toast.error(r.error);
      }
    });

  return (
    <article
      className={cn("rounded-md border border-l-4 bg-card p-3 text-sm shadow-xs", ESTILO[cita.estado])}
      aria-label={`${formatearHora(cita.inicio, zonaHoraria)} ${cita.servicioNombre} ${cita.clienteNombre ?? ""}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium">
            {formatearHora(cita.inicio, zonaHoraria)} – {formatearHora(cita.fin, zonaHoraria)}
          </p>
          <p className="truncate">{cita.clienteNombre ?? "Cliente eliminado"}</p>
          <p className="truncate text-muted-foreground">
            {cita.servicioNombre} · {formatearCOP(cita.precio_cop)}
          </p>
          {cita.notas && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">“{cita.notas}”</p>}
        </div>
        {editable && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" disabled={pendiente} aria-label="Acciones de la cita">
                ⋯
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {cita.estado === "pendiente" && (
                <DropdownMenuItem onSelect={() => cambiar("confirmada")}>Confirmar</DropdownMenuItem>
              )}
              {cita.estado !== "completada" && (
                <DropdownMenuItem onSelect={() => cambiar("completada")}>Marcar completada</DropdownMenuItem>
              )}
              {cita.estado !== "no_asistio" && (
                <DropdownMenuItem onSelect={() => cambiar("no_asistio")}>No asistió</DropdownMenuItem>
              )}
              {cita.clienteNombre && (
                <DropdownMenuItem onSelect={whatsapp}>Enviar por WhatsApp</DropdownMenuItem>
              )}
              {cita.estado !== "cancelada" && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="text-destructive" onSelect={() => cambiar("cancelada")}>
                    Cancelar cita
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      <div className="mt-2 flex gap-1">
        <Badge variant="outline">{NOMBRE[cita.estado]}</Badge>
        {cita.origen === "publico" && <Badge variant="secondary">En línea</Badge>}
      </div>
    </article>
  );
}
