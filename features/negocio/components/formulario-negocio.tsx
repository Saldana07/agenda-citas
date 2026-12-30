"use client";

import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Campo, describedBy } from "@/components/formulario/campo";
import { aplicarErroresServidor } from "@/components/formulario/errores-servidor";
import type { NegocioPanel } from "@/lib/auth/sesion";
import { actualizarNegocio } from "../acciones";
import { TIPOS_NEGOCIO } from "@/lib/tipos-negocio";
import { editarNegocioSchema, ZONAS_HORARIAS } from "../esquemas";

export function FormularioNegocio({ negocio }: { negocio: NegocioPanel }) {
  const [pendiente, iniciar] = useTransition();
  const form = useForm<z.input<typeof editarNegocioSchema>, unknown, z.output<typeof editarNegocioSchema>>({
    mode: "onTouched",
    resolver: zodResolver(editarNegocioSchema),
    defaultValues: {
      nombre: negocio.nombre,
      tipo: negocio.tipo === "salon_belleza" ? "salon_belleza" : "barberia",
      telefonoWhatsapp: negocio.telefono_whatsapp ?? "",
      direccion: negocio.direccion ?? "",
      zonaHoraria: (ZONAS_HORARIAS as readonly string[]).includes(negocio.zona_horaria)
        ? (negocio.zona_horaria as (typeof ZONAS_HORARIAS)[number])
        : "America/Bogota",
      politicaCancelacionHoras: negocio.politica_cancelacion_horas,
      antelacionMinimaMin: negocio.antelacion_minima_min,
      activo: negocio.activo,
    },
  });
  const e = form.formState.errors;

  return (
    <form
      noValidate
      className="grid gap-4"
      onSubmit={form.handleSubmit(() =>
        iniciar(async () => {
          const r = await actualizarNegocio(form.getValues());
          if (r.ok) toast.success("Cambios guardados.");
          else {
            toast.error(r.error);
            aplicarErroresServidor(r.campos, form.setError);
          }
        }),
      )}
    >
      <Campo id="nombre" etiqueta="Nombre" error={e.nombre?.message}>
        <Input
          id="nombre"
          aria-invalid={!!e.nombre}
          aria-describedby={describedBy("nombre", e.nombre?.message)}
          {...form.register("nombre")}
        />
      </Campo>
      <Campo
        id="tipo"
        etiqueta="Tipo de negocio"
        error={e.tipo?.message}
        ayuda="Define cómo se ve tu página de reservas para tus clientes."
      >
        <select
          id="tipo"
          className="h-9 rounded-md border border-input bg-background px-2 text-sm"
          aria-describedby={describedBy("tipo", e.tipo?.message, "ayuda")}
          {...form.register("tipo")}
        >
          {TIPOS_NEGOCIO.map((t) => (
            <option key={t.valor} value={t.valor} disabled={!t.disponible}>
              {t.disponible ? t.nombre : `${t.nombre} (próximamente)`}
            </option>
          ))}
        </select>
      </Campo>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo id="telefonoWhatsapp" etiqueta="WhatsApp" error={e.telefonoWhatsapp?.message}>
          <Input id="telefonoWhatsapp" type="tel" {...form.register("telefonoWhatsapp")} />
        </Campo>
        <Campo id="zonaHoraria" etiqueta="Zona horaria">
          <select
            id="zonaHoraria"
            className="h-9 rounded-md border border-input bg-background px-2 text-sm"
            {...form.register("zonaHoraria")}
          >
            {ZONAS_HORARIAS.map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
          </select>
        </Campo>
      </div>
      <Campo id="direccion" etiqueta="Dirección" error={e.direccion?.message}>
        <Input id="direccion" autoComplete="street-address" {...form.register("direccion")} />
      </Campo>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo
          id="politicaCancelacionHoras"
          etiqueta="Cancelación en línea hasta (horas antes)"
          error={e.politicaCancelacionHoras?.message}
        >
          <Input
            id="politicaCancelacionHoras"
            type="number"
            min={0}
            max={720}
            {...form.register("politicaCancelacionHoras")}
          />
        </Campo>
        <Campo
          id="antelacionMinimaMin"
          etiqueta="Antelación mínima para reservar (min)"
          error={e.antelacionMinimaMin?.message}
        >
          <Input
            id="antelacionMinimaMin"
            type="number"
            min={0}
            step={15}
            {...form.register("antelacionMinimaMin")}
          />
        </Campo>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="size-4" {...form.register("activo")} />
        Reservas en línea activas
      </label>
      <Button type="submit" disabled={pendiente} className="w-fit">
        Guardar
      </Button>
    </form>
  );
}
