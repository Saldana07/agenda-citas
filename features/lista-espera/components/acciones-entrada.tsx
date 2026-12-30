"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { avisarPorWhatsApp, quitarDeLista } from "../acciones-panel";

export function AccionesEntrada({ id, nombre, destacar }: { id: string; nombre: string; destacar: boolean }) {
  const [pendiente, iniciar] = useTransition();

  const avisar = () =>
    iniciar(async () => {
      // La ventana se abre antes del await para que el navegador no la bloquee.
      const ventana = window.open("about:blank", "_blank");
      const r = await avisarPorWhatsApp(id);
      if (r.ok && ventana) {
        ventana.opener = null;
        ventana.location.href = r.datos.url;
        toast.success(`Enlace para ${nombre} listo en WhatsApp.`);
      } else {
        ventana?.close();
        if (!r.ok) toast.error(r.error);
      }
    });

  const quitar = () =>
    iniciar(async () => {
      const r = await quitarDeLista(id);
      if (r.ok) toast.success(`${nombre} salió de la lista.`);
      else toast.error(r.error);
    });

  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant={destacar ? "default" : "outline"} disabled={pendiente} onClick={avisar}>
        <MessageCircle className="size-4" />
        Avisar por WhatsApp
      </Button>
      <Button
        size="sm"
        variant="ghost"
        disabled={pendiente}
        onClick={quitar}
        aria-label={`Quitar a ${nombre} de la lista`}
      >
        Quitar
      </Button>
    </div>
  );
}
