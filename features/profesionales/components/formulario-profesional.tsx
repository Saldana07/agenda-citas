"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Campo, describedBy } from "@/components/formulario/campo";
import { aplicarErroresServidor } from "@/components/formulario/errores-servidor";
import { guardarProfesional } from "../acciones";
import { profesionalSchema } from "../esquemas";

export interface MiembroOpcion {
  id: string;
  etiqueta: string;
}

interface Props {
  profesional: {
    id: string;
    nombre: string;
    bio: string | null;
    activo: boolean;
    miembro_id: string | null;
  } | null;
  miembros: MiembroOpcion[];
  onListo?: () => void;
}

export function FormularioProfesional({ profesional, miembros, onListo }: Props) {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  const form = useForm<z.input<typeof profesionalSchema>, unknown, z.output<typeof profesionalSchema>>({
    mode: "onTouched",
    resolver: zodResolver(profesionalSchema),
    defaultValues: {
      nombre: profesional?.nombre ?? "",
      bio: profesional?.bio ?? "",
      activo: profesional?.activo ?? true,
      miembroId: profesional?.miembro_id ?? "",
    },
  });
  const e = form.formState.errors;

  const enviar = form.handleSubmit(() =>
    iniciar(async () => {
      const r = await guardarProfesional(profesional?.id ?? null, form.getValues());
      if (!r.ok) {
        toast.error(r.error);
        aplicarErroresServidor(r.campos, form.setError);
        return;
      }
      toast.success("Profesional guardado.");
      onListo?.();
      if (!profesional) router.push(`/panel/profesionales/${r.datos.id}` as never);
    }),
  );

  const ayudaMiembro = "Vincúlalo a una cuenta del equipo para que vea y gestione sus propias citas.";
  return (
    <form onSubmit={enviar} noValidate className="grid gap-4">
      <Campo id="nombre" etiqueta="Nombre" error={e.nombre?.message}>
        <Input
          id="nombre"
          aria-invalid={!!e.nombre}
          aria-describedby={describedBy("nombre", e.nombre?.message)}
          {...form.register("nombre")}
        />
      </Campo>
      <Campo id="bio" etiqueta="Presentación (visible al público)" error={e.bio?.message}>
        <Textarea id="bio" rows={3} maxLength={1000} {...form.register("bio")} />
      </Campo>
      <Campo
        id="miembroId"
        etiqueta="Cuenta del equipo (opcional)"
        ayuda={ayudaMiembro}
        error={e.miembroId?.message}
      >
        <select
          id="miembroId"
          className="h-9 rounded-md border border-input bg-background px-2 text-sm"
          aria-describedby={describedBy("miembroId", e.miembroId?.message, ayudaMiembro)}
          {...form.register("miembroId")}
        >
          <option value="">Sin vincular</option>
          {miembros.map((m) => (
            <option key={m.id} value={m.id}>
              {m.etiqueta}
            </option>
          ))}
        </select>
      </Campo>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="size-4" {...form.register("activo")} />
        Activo (recibe reservas)
      </label>
      <Button type="submit" disabled={pendiente} className="w-fit">
        {pendiente ? "Guardando…" : "Guardar"}
      </Button>
    </form>
  );
}
